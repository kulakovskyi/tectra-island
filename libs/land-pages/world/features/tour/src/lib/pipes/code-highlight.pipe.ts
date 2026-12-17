import { Pipe, PipeTransform } from '@angular/core';
import { CODE_TOKEN_PATTERN } from '../data/tour.data';

@Pipe({ name: 'codeHighlight' })
export class CodeHighlightPipe implements PipeTransform {
  transform(source: string): string {
    let html = '';
    let last = 0;
    for (const match of source.matchAll(CODE_TOKEN_PATTERN)) {
      html += this.escapeHtml(source.slice(last, match.index));
      const [text, comment, string, tick, keyword, decorator, key, tag, attribute] = match;
      const kind = comment ? 'c' : string || tick ? 's' : keyword ? 'k' : decorator ? 'd' : key ? 'p' : tag ? 't' : attribute ? 'a' : '';
      html += `<span class="token-${kind}">${this.escapeHtml(text)}</span>`;
      last = (match.index ?? 0) + text.length;
    }
    return html + this.escapeHtml(source.slice(last));
  }

  private escapeHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
