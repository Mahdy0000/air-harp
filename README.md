# Air Harp

**Live: https://mahdy0000.github.io/air-harp/** (open it, press "Use camera", allow the webcam)

Draw strings of light in mid-air with your fingers. Inspired by a reel by sonicdeadhorse
(real-time hand tracking in TouchDesigner). This is a browser version built on MediaPipe Hand Landmarker.

## Run locally
```
npm run setup   # downloads @mediapipe/tasks-vision and the hand_landmarker.task model into vendor/
npm start       # http://localhost:8080
```
Open the page, press "Use camera". Pinch (thumb + index) with both hands, pull apart, release: the thread
stays and plays a note set by its length (shorter = higher, pentatonic scale). Swipe a fingertip across a
thread to pluck it. Threads fade after 40 s (the reel never shows them expire; this is a guess).
No camera? Mouse mode: hold and drag to stretch, release to commit, hover across to pluck.

## Test
`npm test` (pure logic: geometry, tuning, string world, pinch detection).
`?demo=1&skip=4.6` runs a scripted fast-forward for headless screenshots.

## Credits
MediaPipe Tasks Vision (Apache-2.0), model from Google's mediapipe-models bucket. Code: MIT.

## Look
Matched to frame studies of the reel (MediaPipe-style green bones and red joints, ring on the pinch point, dashed
white preview while stretching, pastel threads with ruler ticks and end rings, zigzag wobble plus spark dashes on pluck).
Test mode: `?src=/tests/fixtures/reel.mp4&t=7` runs the hand tracker on a video file instead of the camera (fixture not committed).
