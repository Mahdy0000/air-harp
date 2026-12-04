# Air Harp

Draw strings of light in mid-air with your fingers. Inspired by a reel by sonicdeadhorse
(real-time hand tracking in TouchDesigner). This is a browser version built on MediaPipe Hand Landmarker.

## Run
```
npm run setup   # downloads @mediapipe/tasks-vision and the hand_landmarker.task model into vendor/
npm start       # http://localhost:8080
```
Open the page, press "Use camera". Pinch (thumb + index) with both hands, pull apart, release: the thread
stays and plays a note set by its length (shorter = higher, pentatonic scale). Swipe a fingertip across a
thread to pluck it. Threads fade after 14 s.
No camera? Mouse mode: hold and drag to stretch, release to commit, hover across to pluck.

## Test
`npm test` (pure logic: geometry, tuning, string world, pinch detection).
`?demo=1&skip=4.6` runs a scripted fast-forward for headless screenshots.

## Credits
MediaPipe Tasks Vision (Apache-2.0), model from Google's mediapipe-models bucket. Code: MIT.
