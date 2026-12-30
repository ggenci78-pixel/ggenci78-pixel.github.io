## Local inference assets

- [MediaPipe Tasks Vision 0.10.35](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.35), Google, [Apache License 2.0](./LICENSE-mediapipe.txt).
  Unmodified npm distribution files used here are `vision_bundle.mjs`, `wasm/vision_wasm_module_internal.js` and `wasm/vision_wasm_module_internal.wasm`.
  Package integrity SHA-512 (base64) `HOvadwVRE6JC+45nyYhmnywnr5h/J8KZvOeUNVOG9q/0875pZgItznFB9bRTvLc264YSJqiZ1NsIpCStJw/egg==`.
- [Pose Landmarker Lite float16 v1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task), Google. Unmodified `pose_landmarker_lite.task`, SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`.
  [Official documentation](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) and [BlazePose GHUM model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf), Apache License 2.0.
- `pose.worker.js` connects this prototype to the above assets. Model inputs and outputs are local and transient. Intended for a single visible presenter. Avoid interpreting predictions as measurements of physical distances or identities.
