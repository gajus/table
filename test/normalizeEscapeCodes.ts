import {
  expect,
} from 'chai';
// eslint-disable-next-line import/no-namespace
import * as Sinon from 'sinon';
import {
  createStream, table,
} from '../src';
import {
  normalizeEscapeCodes,
} from '../src/normalizeEscapeCodes';
import {
  closeRed, expectTable, hyperlink, openRed, stringToRed,
} from './utils';

const ESC = '\u001B';

describe('normalizeEscapeCodes', () => {
  it('keeps styles and terminal hyperlinks', () => {
    const inputs = [
      'plain [31m text',
      stringToRed('a'),
      `${ESC}[0ma${ESC}[01;31mb${ESC}[38;5;9mc${ESC}[48;2;255;100;200md\u009B31me`,
      hyperlink('a'),
      hyperlink('a', 'https://example.com', `${ESC}\\`),
    ];

    for (const input of inputs) {
      expect(normalizeEscapeCodes(input)).to.equal(input);
    }
  });
  it('writes resets without a number as a zero', () => {
    expect(normalizeEscapeCodes(`${openRed}a${ESC}[mb${ESC}[;mc`)).to.equal(`${openRed}a${ESC}[0mb${ESC}[0mc`);
  });
  it('removes other codes', () => {
    const codes = [
      '[K', '[2J', '[1;1H', '[?25l', '[>4;2m', '[2 q', '[4:3m', ']0;title\u0007', `]0;title${ESC}\\`, `P1$q${ESC}\\`, '(B', '7',
    ];

    for (const code of codes) {
      expect(normalizeEscapeCodes(`a${ESC}${code}b`)).to.equal('ab');
    }
  });
  it('removes codes that are cut off', () => {
    for (const code of ['', '[', '[31', '[38;5']) {
      expect(normalizeEscapeCodes(`a${ESC}${code}`)).to.equal('a');
      expect(normalizeEscapeCodes(`a${ESC}${code}\nb`)).to.equal('a\nb');
    }
  });

  context('output of grep with colors', () => {
    const match = `${ESC}[01;31m${ESC}[Kdef${ESC}[m${ESC}[K ghi`;

    it('keeps the text of table cells', () => {
      expectTable(table([[match]]), `
╔═════════╗
║ ${ESC}[01;31mdef${ESC}[0m ghi ║
╚═════════╝
      `);
      expectTable(table([[match]], {columns: [{width: 4}]}), `
╔══════╗
║ ${ESC}[01;31mdef${ESC}[0m ${ESC}[0m ║
║ ${ESC}[01;31m${ESC}[0mghi  ║
╚══════╝
      `);
    });
    it('keeps the text of the header', () => {
      expectTable(table([['a long cell']], {header: {content: `${ESC}[Kdef`}}), `
╔═════════════╗
║     def     ║
╟─────────────╢
║ a long cell ║
╚═════════════╝
      `);
    });
    it('keeps the text of stream cells', () => {
      const stub = Sinon.stub(process.stdout, 'write');

      try {
        createStream({columnCount: 1,
          columnDefault: {width: 3}}).write([`${ESC}[Kdef`]);
      } finally {
        stub.restore();
      }

      Sinon.assert.calledOnceWithExactly(stub, '╔═════╗\n║ def ║\n╚═════╝');
    });
  });

  context('a digit between an emoji and a style', () => {
    it('does not become a part of the style', () => {
      expectTable(table([[`🧪🧪 12${stringToRed('abcd')}`]], {columns: [{width: 9}]}), `
╔═══════════╗
║ 🧪🧪 12${openRed}ab${closeRed} ║
║ ${openRed}cd${closeRed}        ║
╚═══════════╝
      `);
    });
  });

  context('many hyperlinks with styles', () => {
    it('does not multiply the styles', () => {
      const file = hyperlink(`${ESC}[0m${ESC}[01;34mabcd${ESC}[0m`);
      const result = table([[file.repeat(8)]], {columns: [{width: 2}]});

      expect(result.split('\n')).to.have.length(19);
      expect(result.length).to.be.below(10_000);
    });
  });
});
