from io import BytesIO
from mimetypes import guess_type
from pathlib import Path
from urllib.parse import unquote, urlsplit

import av
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path('capstone-showcase/dist').resolve()
out = Path(__file__).parent.resolve()
origin = 'http://busflow-capture.test'

def serve(route):
    url = urlsplit(route.request.url)
    path = (root / unquote(url.path.lstrip('/') or 'index.html')).resolve()
    if url.netloc != 'busflow-capture.test' or not path.is_relative_to(root) or not path.is_file():
        route.abort()
        return
    content_type = {'.js':'text/javascript', '.woff2':'font/woff2'}.get(path.suffix, guess_type(path)[0] or 'application/octet-stream')
    route.fulfill(body=path.read_bytes(), content_type=content_type, status=200)

shots = {

    11: ((94,121,1190,637), 56, 'Space', 110),
    12: ((103,118,1189,638), 68, '1', 124),
    13: ((137,142,1143,628), 65, 'S', 104),
}

with sync_playwright() as p, p.chromium.launch(
    args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
) as browser:
    page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=1)
    page.route('**/*',serve)
    page.on('pageerror', lambda error: print('Page error', error, flush=True))
    for idx,(box,warm,key,frames) in shots.items():
        page.goto(f'{origin}/?capture=1&manualCapture=1&shot={idx}#slide={idx}',wait_until='domcontentloaded')
        page.wait_for_function(f'window.__SHOWCASE__?.currentSlide === {idx}',timeout=45000)
        page.evaluate(f'window.__SHOWCASE__.stepFrames({warm})')
        if key:
            page.keyboard.press(key)
        width,height=box[2]-box[0],box[3]-box[1]
        media=out/f'scene-{idx:02d}.mp4'
        with av.open(str(media),'w',options={'movflags':'faststart'}) as mux:
            codec=mux.add_stream('libx264',rate=20,options={'crf':'20','preset':'fast'})
            codec.width=width
            codec.height=height
            codec.pix_fmt='yuv420p'
            for i in range(frames):
                page.evaluate('window.__SHOWCASE__.stepFrames(3)')
                image=Image.open(BytesIO(page.screenshot(type='jpeg',quality=90, timeout=20000))).convert('RGB').crop(box)
                if i in (0,frames//2,frames-1):
                    image.save(out/f'scene-{idx:02d}-{i:03d}.jpg',quality=90)
                for packet in codec.encode(av.VideoFrame.from_image(image)):
                    mux.mux(packet)
            for packet in codec.encode():
                mux.mux(packet)
        print(f'Slide {idx} encoded to {media.name} ({media.stat().st_size:,} bytes)',flush=True)
