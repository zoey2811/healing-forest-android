/**
 * MoveNet SinglePose Lightning 17 点本地离线骨骼引擎（方案 2）
 * - 17 个 COCO 关键点排布与微信 VisionKit 完全一致
 * - 全部模型权重 (~4.8MB) 与 TF.js WASM 均内置在 APK 本地目录，100% 离线零网络依赖
 * - 兼顾手机前置摄像头与智能电视/电视盒子外接 USB 摄像头自动回退
 */
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-converter';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';
import '@tensorflow/tfjs-backend-cpu';
import * as poseDetection from '@tensorflow-models/pose-detection';

let detectorPromise = null;

export async function getMoveNetDetector() {
  if (detectorPromise) return detectorPromise;
  detectorPromise = (async () => {
    setWasmPaths('./tfjs-wasm/');
    try {
      await tf.setBackend('wasm');
    } catch {
      await tf.setBackend('cpu');
    }
    await tf.ready();

    const detector = await poseDetection.createDetector(
      poseDetection.SupportedModels.MoveNet,
      {
        modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
        modelUrl: './movenet/model.json',
        enableSmoothing: true,
        minPoseScore: 0.25,
      }
    );
    return detector;
  })().catch((err) => {
    detectorPromise = null;
    throw err;
  });
  return detectorPromise;
}

/** 兼容手机前置摄像头与安卓电视内置/外接 USB 摄像头 */
export async function openCompatibleCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('NO_MEDIA_DEVICES');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: 320 },
        height: { ideal: 240 },
        frameRate: { ideal: 24, max: 30 },
      },
      audio: false,
    });
  } catch {
    // 智能电视 / 外接 USB 摄像头往往不区分前后置，自动回退通用采集
    return await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 320 },
        height: { ideal: 240 },
      },
      audio: false,
    });
  }
}
