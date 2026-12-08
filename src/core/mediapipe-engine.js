/**
 * MediaPipe Pose Landmarker 100% 本地离线视觉引擎
 * - 全部 WASM 与 pose_landmarker_lite.task 模型均内置在 APK 本地 ./mediapipe/ 目录
 * - 采用稳定 CPU 推理代理，规避安卓 WebView WebGL 显存溢出导致的闪退
 */
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';

let landmarkerPromise = null;

export async function getPoseLandmarker() {
  if (landmarkerPromise) return landmarkerPromise;
  landmarkerPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks('./mediapipe/wasm');
    const landmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: './mediapipe/pose_landmarker_lite.task',
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    return landmarker;
  })().catch((err) => {
    landmarkerPromise = null;
    throw err;
  });
  return landmarkerPromise;
}
