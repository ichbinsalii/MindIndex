package app.mindindex.timingprobe

import android.os.SystemClock
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Times the reaction test with what Android itself reports (docs/DECISIONS.md, D-080). */
class TimingProbeModule : Module() {
  private var recorder: FrameRecorder? = null

  override fun definition() = ModuleDefinition {
    Name("TimingProbe")

    /** The clock of the frame reports and the clock of touch events, read together. */
    Function("clock") {
      listOf(System.nanoTime() / FrameRecorder.NANOS_PER_MS, SystemClock.uptimeMillis().toDouble())
    }

    Function("conditions") {
      FrameRecorder.conditions(appContext.throwingActivity)
    }

    Function("start") {
      recorder?.stop()
      val next = FrameRecorder(appContext.throwingActivity)
      recorder = next
      next.start()
    }

    Function("drawnAfter") { ms: Double ->
      recorder?.drawnAfter(ms)
    }

    Function("stop") {
      val result = recorder?.stop()
      recorder = null
      result
    }

    OnDestroy {
      recorder?.stop()
      recorder = null
    }
  }
}
