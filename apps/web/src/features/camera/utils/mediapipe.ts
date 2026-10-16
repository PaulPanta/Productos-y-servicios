import type { HandLandmarker, PoseLandmarker } from "@mediapipe/tasks-vision"

/** Debe coincidir con la versión instalada de @mediapipe/tasks-vision (verificado por test). */
export const MEDIAPIPE_VERSION = "1.0.1"
export const WASM_BASE_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`
export const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"
export const POSE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"

export interface Trackers {
  readonly hands: HandLandmarker
  readonly pose: PoseLandmarker | null
  readonly delegate: "GPU" | "CPU"
}

let trackersPromise: Promise<Trackers> | null = null

/** Crea (una sola vez) HandLandmarker + PoseLandmarker opcional, con GPU y caída a CPU. */
export const loadTrackers = (withPose: boolean): Promise<Trackers> => {
  trackersPromise ??= createTrackers(withPose).catch((err: unknown) => {
    trackersPromise = null
    throw err
  })
  return trackersPromise
}

const createTrackers = async (withPose: boolean): Promise<Trackers> => {
  const { FilesetResolver, HandLandmarker, PoseLandmarker } = await import("@mediapipe/tasks-vision")
  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE_URL)

  const makeHands = (delegate: "GPU" | "CPU") =>
    HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    })

  let delegate: "GPU" | "CPU" = "GPU"
  let hands: HandLandmarker
  try {
    hands = await makeHands("GPU")
  } catch {
    delegate = "CPU"
    hands = await makeHands("CPU")
  }

  let pose: PoseLandmarker | null = null
  if (withPose) {
    try {
      pose = await PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate },
        runningMode: "VIDEO",
        numPoses: 1,
      })
    } catch {
      // La pose es opcional: sin ella la ubicación se estima sólo con la mano.
      pose = null
    }
  }
  return { hands, pose, delegate }
}
