import {
  alignTableData,
} from './alignTableData';
import {
  calculateRowHeights,
} from './calculateRowHeights';
import {
  drawBorderBottom,
  drawBorderJoin,
  drawBorderTop,
} from './drawBorder';
import {
  drawRow,
} from './drawRow';
import {
  makeStreamConfig,
} from './makeStreamConfig';
import {
  mapDataUsingRowHeights,
} from './mapDataUsingRowHeights';
import {
  padTableData,
} from './padTableData';
import {
  stringifyTableData,
} from './stringifyTableData';
import {
  truncateTableData,
} from './truncateTableData';
import type {
  StreamUserConfig,
  WritableStream,
} from './types/api';
import type {
  Row, StreamConfig,
} from './types/internal';
import {
  extractTruncates,
} from './utils';
import type {
  WrappedCells,
} from './wrapCell';

const prepareData = (data: Row[], config: StreamConfig) => {
  let rows = stringifyTableData(data);

  rows = truncateTableData(rows, extractTruncates(config));

  const wrappedCells: WrappedCells = [];
  const rowHeights = calculateRowHeights(rows, config, wrappedCells);

  rows = mapDataUsingRowHeights(rows, rowHeights, config, wrappedCells);
  rows = alignTableData(rows, config);
  rows = padTableData(rows, config);

  return rows;
};

const create = (row: Row, columnWidths: number[], config: StreamConfig) => {
  const rows = prepareData([row], config);

  const body = rows.map((literalRow) => {
    return drawRow(literalRow, config);
  }).join('');

  let output;

  output = '';

  output += drawBorderTop(columnWidths, config);
  output += body;
  output += drawBorderBottom(columnWidths, config);

  output = output.trimEnd();

  process.stdout.write(output);
};

const append = (row: Row, columnWidths: number[], config: StreamConfig) => {
  const rows = prepareData([row], config);

  const body = rows.map((literalRow) => {
    return drawRow(literalRow, config);
  }).join('');

  let output = '';
  const bottom = drawBorderBottom(columnWidths, config);
  const join = drawBorderJoin(columnWidths, config);

  if (bottom !== '\n') {
    output = '\r\u001B[K';
  } else if (join !== '\n') {
    output = '\n';
  }

  output += join;
  output += body;
  output += bottom;

  output = output.trimEnd();

  process.stdout.write(output);
};

export const createStream = (userConfig: StreamUserConfig): WritableStream => {
  const config = makeStreamConfig(userConfig);

  const columnWidths = Object.values(config.columns).map((column) => {
    return column.width + column.paddingLeft + column.paddingRight;
  });

  let empty = true;
  let ended = false;

  return {
    end: () => {
      if (ended) {
        return;
      }

      ended = true;

      // Rows are written without a trailing newline, so that the next row can replace the bottom border.
      if (!empty) {
        process.stdout.write('\n');
      }
    },
    write: (row: string[]) => {
      if (ended) {
        throw new Error('Cannot write to a stream that has ended.');
      }

      if (row.length !== config.columnCount) {
        throw new Error('Row cell count does not match the config.columnCount.');
      }

      if (empty) {
        empty = false;

        create(row, columnWidths, config);
      } else {
        append(row, columnWidths, config);
      }
    },
  };
};
