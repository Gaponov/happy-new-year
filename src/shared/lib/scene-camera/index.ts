export type CameraPose = { position: [number, number, number]; target: [number, number, number]; zoom: number }
export type SceneCameraPort = { capture: () => CameraPose; apply: (pose: CameraPose) => void; lock: (value: boolean) => void }
export type FinaleView = {width:number;height:number;padding:number;bounds:{min:[number,number,number];max:[number,number,number]};pose:{position:[number,number,number];target:[number,number,number]}}
