package app.mindindex.timingprobe

import android.app.Activity
import android.content.Context
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.PowerManager
import android.os.Process
import android.os.SystemClock
import android.view.FrameMetrics
import android.view.Window

/** A frame that was already being drawn at `ms` does not count, even when it was completed later. */
internal fun completionOfFirstFrameFrom(frames: List<List<Double>>, ms: Double): Double? =
  frames.filter { it[4] >= ms }.minByOrNull { it[4] }?.let { it[0] + it[2] }

/**
 * Records what Android reports about the frames that the app draws. It only listens: it draws
 * nothing, asks for no frame and changes no display setting. Reports arrive on a background thread.
 *
 * All times are milliseconds of System.nanoTime(), the clock of FrameMetrics.
 */
internal class FrameRecorder(private val activity: Activity) {
  private val window: Window = activity.window
  private val displays = activity.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
  private val thread = HandlerThread("timing-probe", Process.THREAD_PRIORITY_DEFAULT).apply { start() }
  private val handler = Handler(thread.looper)

  private val frames = ArrayList<List<Double>>()
  private val refresh = ArrayList<List<Double>>()
  private var missedReports = 0

  private val frameListener = Window.OnFrameMetricsAvailableListener { _, metrics, missed ->
    val frame = listOf(
      metrics.getMetric(FrameMetrics.INTENDED_VSYNC_TIMESTAMP) / NANOS_PER_MS,
      metrics.getMetric(FrameMetrics.VSYNC_TIMESTAMP) / NANOS_PER_MS,
      // From the intended vsync until the frame was handed to the display system.
      metrics.getMetric(FrameMetrics.TOTAL_DURATION) / NANOS_PER_MS,
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        metrics.getMetric(FrameMetrics.DEADLINE) / NANOS_PER_MS
      } else {
        -1.0
      },
      // When layout and drawing began. React Native changes its views just before, in the animation
      // phase of the same frame, so all that was changed up to this moment is in the frame.
      (
        metrics.getMetric(FrameMetrics.INTENDED_VSYNC_TIMESTAMP) +
          metrics.getMetric(FrameMetrics.UNKNOWN_DELAY_DURATION) +
          metrics.getMetric(FrameMetrics.INPUT_HANDLING_DURATION) +
          metrics.getMetric(FrameMetrics.ANIMATION_DURATION)
        ) / NANOS_PER_MS,
    )
    synchronized(this) {
      missedReports += missed
      if (frames.size < MAX_FRAMES) frames.add(frame)
    }
  }

  private val displayListener = object : DisplayManager.DisplayListener {
    override fun onDisplayAdded(displayId: Int) = Unit

    override fun onDisplayRemoved(displayId: Int) = Unit

    override fun onDisplayChanged(displayId: Int) = noteRefreshRate()
  }

  /** False when this Android version gives no usable frame reports. */
  fun start(): Boolean {
    noteRefreshRate()
    displays.registerDisplayListener(displayListener, handler)
    // The timestamps of a frame report exist from Android 8 on.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
    activity.runOnUiThread { window.addOnFrameMetricsAvailableListener(frameListener, handler) }
    return true
  }

  /**
   * When the first frame whose drawing began after `ms` was completed, or null when none is reported.
   * Android reports a frame some time after it was drawn, so a very early touch can be faster: then
   * this waits a moment. It is asked after the touch has been dated, on the JavaScript thread, which draws nothing.
   */
  fun drawnAfter(ms: Double): Double? {
    val until = SystemClock.uptimeMillis() + REPORT_WAIT_MS
    while (true) {
      val drawn = synchronized(this) { completionOfFirstFrameFrom(frames, ms) }
      if (drawn != null || SystemClock.uptimeMillis() >= until) return drawn
      SystemClock.sleep(2)
    }
  }

  fun stop(): Map<String, Any> {
    displays.unregisterDisplayListener(displayListener)
    activity.runOnUiThread {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) window.removeOnFrameMetricsAvailableListener(frameListener)
      thread.quitSafely()
    }
    return synchronized(this) {
      mapOf(
        "frames" to ArrayList(frames),
        "refresh" to ArrayList(refresh),
        "missedReports" to missedReports,
      )
    }
  }

  private fun noteRefreshRate() {
    val rate = window.decorView.display?.refreshRate ?: return
    synchronized(this) {
      if (refresh.size < MAX_FRAMES) refresh.add(listOf(System.nanoTime() / NANOS_PER_MS, rate.toDouble()))
    }
  }

  companion object {
    const val NANOS_PER_MS = 1_000_000.0
    private const val MAX_FRAMES = 20_000
    private const val REPORT_WAIT_MS = 100L

    fun conditions(activity: Activity): Map<String, Any> {
      val power = activity.getSystemService(Context.POWER_SERVICE) as PowerManager
      val display = activity.window.decorView.display
      return mapOf(
        "androidApi" to Build.VERSION.SDK_INT,
        "powerSaving" to power.isPowerSaveMode,
        "thermalStatus" to if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) power.currentThermalStatus else -1,
        "refreshRates" to (display?.supportedModes?.map { it.refreshRate.toDouble() }?.distinct() ?: emptyList<Double>()),
      )
    }
  }
}
