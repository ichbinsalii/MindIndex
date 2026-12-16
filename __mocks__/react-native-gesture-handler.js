const React = require('react');
const { View } = require('react-native');

// Preserve the production gesture callbacks so screen tests can exercise
// layout, preview, cancellation and commit without a native gesture runtime.
function GestureDetector({ gesture, children }) {
  const [pan, tap] = gesture;
  return React.createElement(
    View,
    {
      onScrubberTap: (x) => {
        if (tap.enabled) tap.onDeactivate({ x, canceled: false });
      },
      onScrubberStart: (x) => {
        if (pan.enabled) pan.onActivate({ x });
      },
      onScrubberMove: (x) => {
        if (pan.enabled) pan.onUpdate({ x });
      },
      onScrubberEnd: (x) => {
        if (!pan.enabled) return;
        pan.onDeactivate({ x, canceled: false });
        pan.onFinalize({ x, canceled: false });
      },
      onScrubberCancel: (x) => {
        if (!pan.enabled) return;
        pan.onDeactivate({ x, canceled: true });
        pan.onFinalize({ x, canceled: true });
      },
    },
    children,
  );
}

module.exports = {
  GestureHandlerRootView: View,
  GestureDetector,
  usePanGesture: (config) => config,
  useTapGesture: (config) => config,
  useCompetingGestures: (...gestures) => gestures,
};
