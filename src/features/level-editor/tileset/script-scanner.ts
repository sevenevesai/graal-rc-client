/** Cursor over GS1/GS2 source. Every method skips whitespace and comments before it looks. */
export class ScriptScanner {
  private position = 0;

  constructor(private readonly source: string) {}

  /** The next significant character, or an empty string at the end. */
  peek(): string {
    this.skipTrivia();
    return this.source[this.position] ?? '';
  }

  skipChar(): void {
    this.position++;
  }

  accept(char: string): boolean {
    if (this.peek() !== char) return false;
    this.position++;
    return true;
  }

  acceptWord(word: string): boolean {
    this.skipTrivia();
    const end = this.position + word.length;
    if (!this.source.startsWith(word, this.position) || /\w/.test(this.source[end] ?? '')) {
      return false;
    }
    this.position = end;
    return true;
  }

  /** A name such as `addtiledef` or `this.tiles`, or an empty string. */
  readPath(): string {
    this.skipTrivia();
    const start = this.position;
    while (/[\w.]/.test(this.source[this.position] ?? '')) this.position++;
    return this.source.slice(start, this.position);
  }

  /** The text between the parentheses that start here, or an empty string if there are none. */
  readParentheses(): string {
    if (!this.accept('(')) return '';
    const start = this.position;
    const end = this.findAtTopLevel(')');
    this.position = end + 1;
    return this.source.slice(start, end);
  }

  /** The rest of the statement. Its semicolon is consumed; a closing bracket is left in place. */
  readStatement(): string {
    this.skipTrivia();
    const start = this.position;
    this.position = this.findAtTopLevel(';');
    const text = this.source.slice(start, this.position).trim();
    if (this.source[this.position] === ';') this.position++;
    return text;
  }

  /**
   * Position of `target` outside quotes, comments and nested brackets, stopping early at a bracket
   * that closes an enclosing group. The end of the source when neither is found.
   */
  private findAtTopLevel(target: string): number {
    let depth = 0;
    let at = this.position;
    while (at < this.source.length) {
      const char = this.source[at];
      if (depth === 0 && char === target) return at;
      if (char === '"' || char === "'") {
        const end = this.source.indexOf(char, at + 1);
        at = end < 0 ? this.source.length : end + 1;
        continue;
      }
      const afterComment = this.commentEnd(at);
      if (afterComment > at) {
        at = afterComment;
        continue;
      }
      if ('([{'.includes(char)) depth++;
      else if (')]}'.includes(char) && depth-- === 0) return at;
      at++;
    }
    return at;
  }

  private skipTrivia(): void {
    for (;;) {
      while (/\s/.test(this.source[this.position] ?? '')) this.position++;
      const afterComment = this.commentEnd(this.position);
      if (afterComment === this.position) return;
      this.position = afterComment;
    }
  }

  /** The position after the comment that starts at `at`, or `at` itself. */
  private commentEnd(at: number): number {
    const isLine = this.source.startsWith('//', at);
    if (!isLine && !this.source.startsWith('/*', at)) return at;
    const end = isLine ? this.source.indexOf('\n', at) : this.source.indexOf('*/', at + 2) + 2;
    return end < at + 2 ? this.source.length : end;
  }
}
