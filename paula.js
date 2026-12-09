const express = require('express');
const puppeteer = require('puppeteer-core');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

// Ruta estándar de Google Chrome en Windows
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function interpretarOrden(orden) {
  const texto = orden.trim();
  const lower = texto.toLowerCase();

  let plataforma = 'youtube';
  if (lower.includes('youtube music') || lower.includes('yt music') || lower.includes('musica') || lower.includes('música')) {
    plataforma = 'music';
  } else if (lower.includes('youtube kids') || lower.includes('yt kids') || lower.includes('kids') || lower.includes('niños')) {
    plataforma = 'kids';
  }

  const modoExacto = ['reproduce', 'pon ', 'exacto', 'abre el video', 'ponme'].some(p => lower.includes(p));

  const consulta = texto
    .replace(/\b(paula|busca|buscar|en|youtube music|youtube kids|youtube|yt music|yt kids|pon|ponme|reproduce|abre|contenido similar a|algo parecido a|exacto)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || texto;

  return { plataforma, consulta, modoExacto };
}

async function ejecutarEnChrome(plataforma, consulta, modoExacto) {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: false,
    defaultViewport: null,
    userDataDir: path.join(__dirname, 'perfil_chrome_paula'),
    args: ['--start-maximized']
  });

  const pages = await browser.pages();
  const page = pages.length > 0 ? pages[0] : await browser.newPage();

  if (plataforma === 'music') {
    await page.goto('https://music.youtube.com', { waitUntil: 'networkidle2' });
    await page.waitForSelector('ytmusic-search-box input');
    await page.click('ytmusic-search-box input');
    await page.type('ytmusic-search-box input', consulta, { delay: 50 });
    await page.keyboard.press('Enter');

    if (modoExacto) {
      await page.waitForSelector('ytmusic-responsive-list-item-renderer a', { timeout: 6000 });
      await page.click('ytmusic-responsive-list-item-renderer a');
    }
  } else if (plataforma === 'kids') {
    await page.goto('https://www.youtubekids.com', { waitUntil: 'networkidle2' });
    const selectorInput = "input#search-input, input[type='search'], input[placeholder*='Buscar']";
    await page.waitForSelector(selectorInput, { timeout: 8000 });
    await page.click(selectorInput);
    await page.type(selectorInput, consulta, { delay: 50 });
    await page.keyboard.press('Enter');

    if (modoExacto) {
      await page.waitForSelector('ytk-compact-video-renderer a, a#thumbnail', { timeout: 6000 });
      await page.click('ytk-compact-video-renderer a, a#thumbnail');
    }
  } else {
    await page.goto('https://www.youtube.com', { waitUntil: 'networkidle2' });
    await page.waitForSelector("input[name='search_query']");
    await page.click("input[name='search_query']");
    await page.type("input[name='search_query']", consulta, { delay: 50 });
    await page.keyboard.press('Enter');

    if (modoExacto) {
      await page.waitForSelector('ytd-video-renderer a#video-title', { timeout: 6000 });
      await page.click('ytd-video-renderer a#video-title');
    }
  }
}

app.post('/orden', async (req, res) => {
  const { orden } = req.body;
  if (!orden || !orden.trim()) {
    return res.json({ ok: false, mensaje: 'Escribe qué quieres que busque Paula.' });
  }

  const { plataforma, consulta, modoExacto } = interpretarOrden(orden);
  const nombres = { youtube: 'YouTube', music: 'YouTube Music', kids: 'YouTube Kids' };
  const accion = modoExacto ? 'reproduciendo exactamente' : 'buscando contenido similar a';

  try {
    await ejecutarEnChrome(plataforma, consulta, modoExacto);
    res.json({ ok: true, mensaje: `Paula está ${accion} «${consulta}» en ${nombres[plataforma]}.` });
  } catch (error) {
    res.json({ ok: false, mensaje: `Error al controlar Chrome: ${error.message}` });
  }
});

app.listen(3000, () => {
  console.log('Paula está activa en http://localhost:3000');
});