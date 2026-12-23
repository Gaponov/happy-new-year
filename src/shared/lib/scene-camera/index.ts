export type CameraPose = { position: [number, number, number]; target: [number, number, number]; zoom: number }
export type SceneCameraPort = { capture: () => CameraPose; apply: (pose: CameraPose) => void; lock: (value: boolean) => void }
