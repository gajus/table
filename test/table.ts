/* eslint-disable max-nested-callbacks */

import {
  expect,
} from 'chai';
import {
  table,
} from '../src';
import type {
  TableUserConfig,
} from '../src';
import {
  closeRed, expectTable, hyperlink, openRed,
} from './utils';

const data = [
  ['Lorem ipsum', 'dolor sit'],
  ['amet', 'consectetur'],
  ['adipiscing', 'elit'],
];

const basicConfig: TableUserConfig = {
  columnDefault: {
    width: 5,
  },
};

describe('drawTable', () => {
  describe('drawHorizontalLine', () => {
    context('only draw top and bottom borders', () => {
      it('draws proper borders', () => {
        const config: TableUserConfig = {
          ...basicConfig,
          drawHorizontalLine: (index, size) => {
            return index === 0 || index === size;
          },
        };

        expect(table(data, config)).to.be.deep.equal(`
╔═══════╤═══════╗
║ Lorem │ dolor ║
║ ipsum │ sit   ║
║ amet  │ conse ║
║       │ ctetu ║
║       │ r     ║
║ adipi │ elit  ║
║ scing │       ║
╚═══════╧═══════╝
`.trimLeft());
      });
    });

    context('only draw inner borders', () => {
      it('draws proper borders', () => {
        const config: TableUserConfig = {
          ...basicConfig,
          drawHorizontalLine: (index, size) => {
            return index > 0 && index < size;
          },
        };

        expect(table(data, config)).to.be.deep.equal(`
║ Lorem │ dolor ║
║ ipsum │ sit   ║
╟───────┼───────╢
║ amet  │ conse ║
║       │ ctetu ║
║       │ r     ║
╟───────┼───────╢
║ adipi │ elit  ║
║ scing │       ║
`.trimLeft());
      });
    });

    context('only draw top and next-to-last borders', () => {
      it('draws proper borders', () => {
        const config: TableUserConfig = {
          ...basicConfig,
          drawHorizontalLine: (index, size) => {
            return index === 0 || index === size - 1;
          },
        };

        expect(table(data, config)).to.be.deep.equal(`
╔═══════╤═══════╗
║ Lorem │ dolor ║
║ ipsum │ sit   ║
║ amet  │ conse ║
║       │ ctetu ║
║       │ r     ║
╟───────┼───────╢
║ adipi │ elit  ║
║ scing │       ║
`.trimLeft());
      });
    });
  });

  context('header', () => {
    it('draw properly', () => {
      const config: TableUserConfig = {
        ...basicConfig,
        header: {
          content: 'This is the long long header',
        },
      };

      expect(table(data, config)).to.be.deep.equal(`
╔═══════════════╗
║ This is the l ║
║ ong long head ║
║      er       ║
╟───────┬───────╢
║ Lorem │ dolor ║
║ ipsum │ sit   ║
╟───────┼───────╢
║ amet  │ conse ║
║       │ ctetu ║
║       │ r     ║
╟───────┼───────╢
║ adipi │ elit  ║
║ scing │       ║
╚═══════╧═══════╝
`.trimLeft());
    });
  });

  context('cell content containing zero-width format characters', () => {
    // Persian "می‌خواهم" (ZWNJ) and a right-to-left mark before Arabic text: neither occupies a terminal column
    it('measures a zero-width non-joiner and a right-to-left mark as zero columns', () => {
      expectTable(table([['می\u200Cخواهم', 'a'], ['x', '\u200Fاب']]), `
╔═════════╤════╗
║ می\u200Cخواهم │ a  ║
╟─────────┼────╢
║ x       │ \u200Fاب ║
╚═════════╧════╝
`);
    });
  });

  context('cell content containing emoji', () => {
    it('wraps a header (#210)', () => {
      expectTable(table([['A', 'B']], {
        header: {
          content: '🧪aaaa',
        },
      }), `
╔═══════╗
║ 🧪aaa ║
║   a   ║
╟───┬───╢
║ A │ B ║
╚═══╧═══╝
`);
    });

    it('keeps every line of a multi-line cell', () => {
      expectTable(table([['🧪a\nbc']]), `
╔═════╗
║ 🧪a ║
║ bc  ║
╚═════╝
`);
    });
  });

  context('truncate', () => {
    it('does not truncate the header to the first column', () => {
      expectTable(table([['abcdefghij', 'x']], {
        columns: [{truncate: 5}, {}],
        header: {
          content: 'HEADERHEADER',
        },
      }), `
╔════════════════╗
║  HEADERHEADER  ║
╟────────────┬───╢
║ abcd…      │ x ║
╚════════════╧═══╝
`);
    });

    it('closes the colour of truncated text before the border (#220)', () => {
      expectTable(table([[`${openRed}${'a'.repeat(20)}${closeRed}`]], {
        columns: [{truncate: 15,
          width: 10}],
      }), `
╔════════════╗
║ ${openRed}aaaaaaaaaa${closeRed} ║
║ ${openRed}aaaa${closeRed}…      ║
╚════════════╝
`);
    });
  });

  context('terminal hyperlinks', () => {
    it('keeps a hyperlink whose text fits in the cell (#113)', () => {
      expectTable(table([[hyperlink('foo')]]), `
╔═════╗
║ ${hyperlink('foo')} ║
╚═════╝
`);
    });

    it('reopens a hyperlink on each line that it wraps onto (#113)', () => {
      expectTable(table([[hyperlink('This is a link to example.com')]], {
        columns: [{width: 10}],
      }), `
╔════════════╗
║ ${hyperlink('This is a ')} ║
║ ${hyperlink('link to ex')} ║
║ ${hyperlink('ample.com')}  ║
╚════════════╝
`);
    });
  });

  context('vertical alignment', () => {
    // eslint-disable-next-line @typescript-eslint/no-shadow
    const data = [
      ['Lorem ipsum dolor sit amet, consectetur adipiscing elit',
        'Phasellus pulvinar nibh sed',
        'Phasellus pulvinar nibh sed',
        'Phasellus pulvinar nibh sed'],
    ];
    it('works properly', () => {
      const result = table(data, {
        columnDefault: {
          width: 10,
        },
        columns: [
          {},
          {verticalAlignment: 'top'},
          {verticalAlignment: 'middle'},
          {verticalAlignment: 'bottom'}],
      });

      expectTable(result, `
╔════════════╤════════════╤════════════╤════════════╗
║ Lorem ipsu │ Phasellus  │            │            ║
║ m dolor si │ pulvinar n │ Phasellus  │            ║
║ t amet, co │ ibh sed    │ pulvinar n │            ║
║ nsectetur  │            │ ibh sed    │ Phasellus  ║
║ adipiscing │            │            │ pulvinar n ║
║ elit       │            │            │ ibh sed    ║
╚════════════╧════════════╧════════════╧════════════╝`);
    });

    it('works with horizontal alignment', () => {
      const result = table(data, {
        columnDefault: {
          width: 8,
          wrapWord: true,
        },
        columns: [
          {},
          {alignment: 'center',
            verticalAlignment: 'top'},
          {alignment: 'right',
            verticalAlignment: 'middle'},
          {alignment: 'left',
            verticalAlignment: 'bottom'}],
      });

      expectTable(result, `
╔══════════╤══════════╤══════════╤══════════╗
║ Lorem    │ Phasellu │          │          ║
║ ipsum    │    s     │          │          ║
║ dolor    │ pulvinar │ Phasellu │          ║
║ sit      │ nibh sed │        s │          ║
║ amet,    │          │ pulvinar │          ║
║ consecte │          │ nibh sed │ Phasellu ║
║ tur      │          │          │ s        ║
║ adipisci │          │          │ pulvinar ║
║ ng elit  │          │          │ nibh sed ║
╚══════════╧══════════╧══════════╧══════════╝`);
    });
  });

  context('readonly array data type input', () => {
    it('works properly', () => {
      const dataReadonly = data as ReadonlyArray<readonly string[]>;

      const result = table(dataReadonly);

      expectTable(result, `
╔═════════════╤═════════════╗
║ Lorem ipsum │ dolor sit   ║
╟─────────────┼─────────────╢
║ amet        │ consectetur ║
╟─────────────┼─────────────╢
║ adipiscing  │ elit        ║
╚═════════════╧═════════════╝`);
    });
  });
});
