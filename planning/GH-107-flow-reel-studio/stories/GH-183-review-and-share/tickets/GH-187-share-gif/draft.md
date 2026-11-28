# Share as a GIF

**Problem:** a pull request shows a GIF inline, not an MP4 link; making one by hand takes ffmpeg flags nobody remembers.

**Change** (story decision 004): Share's "GIF for a pull request" makes `<script>.gif` beside the reel in the composer
image (ffmpeg, palette, a width and frame rate that keep it to a few MB), taking its turn at heavy work;
`flow-reel export <script> --gif` too. The studio shows it being made and its size when done.

**For the ticket pass:** whether it is a run (a kind with one phase, its history and turn) or a container job; the
width, frame rate and size limit; the e2e test in the image.

**Done when:** a GIF of the example reel is made in the image, under the size limit, plays its steps, and shows in
Share with its size; it never runs ffmpeg on the host.
