/* eslint-disable max-nested-callbacks */

import {
  expect,
} from 'chai';
import {
  makeTableConfig,
} from '../src/makeTableConfig';

describe('makeConfig', () => {
  const rows = [['aaaaa']];

  it('does not affect the parameter configuration object', () => {
    const config = {};
    makeTableConfig(rows, config);

    expect(config).to.deep.equal({});
  });

  context('column', () => {
    context('"alignment"', () => {
      context('is not provided', () => {
        it('defaults to "left"', () => {
          const config = makeTableConfig(rows);

          expect(config.columns[0].alignment).to.equal('left');
        });
      });

      context('is provided', () => {
        it('uses the custom value', () => {
          const config = makeTableConfig(rows, {columns: {
            0: {alignment: 'center'},
          }});

          expect(config.columns[0].alignment).to.equal('center');
        });
      });
    });

    context('"width"', () => {
      context('is not provided', () => {
        it('defaults to the maximum column width', () => {
          const config = makeTableConfig(rows);

          expect(config.columns[0].width).to.equal(5);
        });
      });

      context('is provided', () => {
        it('uses the custom value', () => {
          const config = makeTableConfig(rows, {columns: {0: {width: 7}}});

          expect(config.columns[0].width).to.equal(7);
        });
      });
    });

    context('"padding"', () => {
      context('is not provided', () => {
        it('defaults to 1', () => {
          const config = makeTableConfig(rows);

          expect(config.columns[0].paddingLeft).to.equal(1);
          expect(config.columns[0].paddingRight).to.equal(1);
        });
      });

      context('is provided', () => {
        it('uses the custom value', () => {
          const config = makeTableConfig(rows, {columns: {0: {paddingLeft: 3,
            paddingRight: 2}}});

          expect(config.columns[0].paddingLeft).to.equal(3);
          expect(config.columns[0].paddingRight).to.equal(2);
        });
      });
    });
  });

  context('"drawVerticalLine', () => {
    context('is not provided', () => {
      it('defaults to retuning true', () => {
        const config = makeTableConfig(rows);

        expect(config.drawVerticalLine(-1, -1)).to.equal(true);
      });
    });

    context('is provided', () => {
      it('uses the custom function', () => {
        const config = makeTableConfig(rows, {drawVerticalLine: () => {
          return false;
        }});

        expect(config.drawVerticalLine(-1, -1)).to.equal(false);
      });
    });
  });

  context('"drawHorizontalLine', () => {
    context('is not provided', () => {
      it('defaults to retuning true', () => {
        const config = makeTableConfig([['aaaaa']]);

        expect(config.drawHorizontalLine(-1, -1)).to.equal(true);
      });
    });

    context('is provided', () => {
      it('uses the custom function', () => {
        const config = makeTableConfig(rows, {drawHorizontalLine: () => {
          return false;
        }});

        expect(config.drawHorizontalLine(-1, -1)).to.be.equal(false);
      });
    });
  });

  context('"singleLine', () => {
    context('is not provided', () => {
      it('defaults to retuning false', () => {
        const config = makeTableConfig(rows);

        expect(config.singleLine).to.equal(false);
      });
    });

    context('is provided', () => {
      it('uses the custom value', () => {
        const config = makeTableConfig(rows, {singleLine: true});

        expect(config.singleLine).to.equal(true);
      });
    });
  });

  context('optional settings that are explicitly undefined', () => {
    it('keeps the defaults of column settings', () => {
      const [column] = makeTableConfig(rows, {
        columns: [{alignment: undefined,
          paddingLeft: undefined,
          paddingRight: undefined,
          truncate: undefined,
          verticalAlignment: undefined,
          width: undefined,
          wrapWord: undefined}],
      }).columns;

      expect(column).to.deep.equal(makeTableConfig(rows).columns[0]);
    });

    it('keeps the defaults of columnDefault settings', () => {
      const config = makeTableConfig(rows, {
        columnDefault: {paddingLeft: undefined,
          truncate: undefined,
          width: undefined},
      });

      expect(config.columns).to.deep.equal(makeTableConfig(rows).columns);
    });

    it('keeps the default border characters', () => {
      const config = makeTableConfig(rows, {border: {topBody: undefined}});

      expect(config.border).to.deep.equal(makeTableConfig(rows).border);
    });
  });
});
