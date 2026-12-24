// @vitest-environment jsdom
/** What is let through of an SVG that anybody may have written. */
import { describe, expect, it } from 'vitest';
import { safeSvg } from '../../src/ui/logoPicture';
import { logo } from '../pack/invented';

const svg = (inside: string, attributes = 'viewBox="0 0 10 10"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attributes}>${inside}</svg>`;
const parsed = (text: string) => new DOMParser().parseFromString(safeSvg(text)!, 'image/svg+xml').documentElement;

describe('safeSvg', () => {
  it('keeps the shapes, their colours and their gradients', () => {
    expect(safeSvg(logo(3))).toContain('<circle');
    const root = parsed(svg(`
      <title>Zorblax</title><defs>
        <linearGradient id="a"><stop offset="0" stop-color="#fff"/><stop offset="100%" style="stop-color:rgb(1, 2, 3);stop-opacity:.5"/></linearGradient>
        <linearGradient id="b" xlink:href="#a" gradientTransform="rotate(45)"/>
        <clipPath id="c"><rect width="5" height="5"/></clipPath>
      </defs><g id="Livello 1/2" clip-path="url(#c)" class="x" data-name="y"><path d="M0 0h10v10z" style="fill:url('#b'); stroke : none"/></g>`));
    expect(root.querySelector('title')).toBeNull();
    expect(root.querySelectorAll('stop')).toHaveLength(2);
    expect(root.querySelectorAll('stop')[1]!.getAttribute('stop-color')).toBe('rgb(1, 2, 3)');
    expect(root.querySelector('#b')!.getAttribute('href')).toBe('#a');
    expect(root.querySelector('path')!.getAttribute('fill')).toBe('url(#b)');
    expect(root.querySelector('g')!.getAttributeNames()).toEqual(['clip-path']);
  });

  it('fits it in 256 pixels, whatever size it says it has', () => {
    const size = (attributes: string) => {
      const root = parsed(svg('<path d="M0 0h1"/>', attributes));
      return [root.getAttribute('width'), root.getAttribute('height'), root.getAttribute('viewBox')];
    };
    expect(size('viewBox="0 0 40 10" width="90000" height="90000"')).toEqual(['256', '64', '0 0 40 10']);
    expect(size('width="50px" height="100"')).toEqual(['128', '256', '0 0 50 100']);
    expect(safeSvg(svg('<path d="M0 0h1"/>', ''))).toBeNull();
    expect(safeSvg(svg('<path d="M0 0h1"/>', 'viewBox="0 0 0 10"'))).toBeNull();
    expect(safeSvg(svg('<path d="M0 0h1"/>', 'viewBox="0 0 1e400 10"'))).toBeNull();
  });

  /** Each level holds ten times the one below. */
  const bomb = (levels: number) => Array.from({ length: levels }, (_, i) =>
    `<g id="l${i}">${i === 0 ? '<path d="M0 0h1"/>' : `<use href="#l${i - 1}"/>`.repeat(10)}</g>`).join('');
  it.each([
    ['a script', '<script>top.hacked=1</script>'],
    ['a script of another language', '<script xmlns="http://www.w3.org/1999/xhtml">1</script>'],
    ['a handler', '<rect width="1" height="1" onclick="alert(1)"/>'],
    ['a page inside', '<foreignObject width="1" height="1"><p xmlns="http://www.w3.org/1999/xhtml">x</p></foreignObject>'],
    ['copies of copies', bomb(6)],
    ['one copy', '<path id="a" d="M0 0h1"/><use href="#a"/>'],
    ['a picture from elsewhere', '<image href="https://example.com/x.png" width="1" height="1"/>'],
    ['a colour from elsewhere', '<rect width="1" height="1" fill="url(https://example.com/x#a)"/>'],
    ['the same in a style', '<rect width="1" height="1" style="fill:url(//example.com/x)"/>'],
    ['a style sheet', '<style>@import "https://example.com/x.css";</style><path d="M0 0h1"/>'],
    ['a gradient from elsewhere', '<linearGradient id="a" href="https://example.com/x#a"/><path d="M0 0h1"/>'],
    ['a filter', '<rect width="1" height="1" filter="url(#f)"/>'],
    ['something that moves', '<rect width="1" height="1"><animate attributeName="x" to="5"/></rect>'],
    ['a link', '<a href="javascript:alert(1)"><path d="M0 0h1"/></a>'],
    ['endless dashes', '<path d="M0 0h1000000" stroke="red" stroke-dasharray=".0001"/>'],
    ['masks in masks', '<mask id="a"><rect mask="url(#b)" width="1" height="1"/></mask><mask id="b"><path d="M0 0h1"/></mask><path mask="url(#a)" d="M0 0h1"/>'],
    ['a mask of many shapes used many times', `<mask id="a">${'<path d="M0 0h1"/>'.repeat(500)}</mask>${'<path mask="url(#a)" d="M0 0h1"/>'.repeat(500)}`],
    ['too many shapes', '<path d="M0 0h1"/>'.repeat(5000)],
    ['too deep', `${'<g>'.repeat(200)}<path d="M0 0h1"/>${'</g>'.repeat(200)}`],
    ['nothing to draw', '<title>Vuoto</title>'],
  ])('refuses %s', (_what, inside) => {
    expect(safeSvg(svg(inside))).toBeNull();
  });

  it('refuses entities, and what is not an SVG', () => {
    expect(safeSvg(`<!DOCTYPE svg [<!ENTITY a "aaaa">]>${svg('<path d="M0 0h1"/>')}`)).toBeNull();
    expect(safeSvg(`<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">${svg('<path d="M0 0h1"/>')}`)).not.toBeNull();
    for (const text of ['', 'solo testo', '<html/>', '<svg>', '<svg viewBox="0 0 1 1"><path d="M0 0h1"/></svg>']) expect(safeSvg(text)).toBeNull();
  });
});
