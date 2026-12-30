// 파일 하나로 된 시험용 게임 만들기: npm run single  →  dist-single/hippo.html
// 광고는 빼고, "모든 단계 열기" 단추를 넣는다. 공개용은 npm run build가 만드는 dist다.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), d = root + 'dist/assets/';
const b64 = (f: string, t: string) => `data:${t};base64,` + readFileSync(root + 'public/assets/' + f).toString('base64');
const js = readdirSync(d).find((f) => /^index.*\.js$/.test(f))!, css = readdirSync(d).find((f) => /^index.*\.css$/.test(f))!;
const style = readFileSync(d + css, 'utf8').replace(/url\([^)]*jua\.woff2[^)]*\)/, () => `url(${b64('jua.woff2', 'font/woff2')})`);
const code = readFileSync(d + js, 'utf8').replace(/<\/script/gi, '<\\/script');
const html = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>아기 하마 구하기</title>
<meta name="claude:search" content="물속에서 덩굴 선을 그어 아기 하마를 피라니아에게서 지키는 휴대폰용 퍼즐 게임. 난이도 셋과 50단계, 돌아 들어오는 가면 쓴 피라니아, 물리면 끊어지는 덩굴, 10단계마다 꾸미기 선물, 막는 중에 덧그리기, 옮는 하품, 별 모으기. 장마다 다른 배경음악과 효과음. 만화풍 물속 그림.">
<style>${style}</style></head>
<body><canvas id="game" aria-label="아기 하마 구하기 게임 화면"></canvas><div id="msg">하마를 깨우는 중...</div>
<script>window.HIPPO_TEST=true;window.HIPPO_ASSETS={hippo:"${b64('hippo.png', 'image/png')}",background:"${b64('background.png', 'image/png')}"};</script>
<script type="module">${code}</script></body></html>`;
mkdirSync(root + 'dist-single', { recursive: true }); writeFileSync(root + 'dist-single/hippo.html', html);
console.log('dist-single/hippo.html', Math.round(html.length / 1024) + 'KB');
