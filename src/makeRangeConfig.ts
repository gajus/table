import type {
  CellUserConfig, SpanningCellConfig,
} from './types/api';
import type {
  ColumnConfig, RangeConfig,
} from './types/internal';
import {
  calculateRangeCoordinate,
} from './utils';

export const makeRangeConfig = (spanningCellConfig: SpanningCellConfig, columnsConfig: ColumnConfig[]): RangeConfig => {
  const {topLeft, bottomRight} = calculateRangeCoordinate(spanningCellConfig);

  const cellConfig: Required<CellUserConfig> = {
    ...columnsConfig[topLeft.col],
    ...spanningCellConfig,
    paddingRight:
      spanningCellConfig.paddingRight ??
      columnsConfig[bottomRight.col].paddingRight,
    // A cell that spans several columns (the header spans all of them) is as
    // wide as those columns together, so unless it sets its own truncate
    // value it is truncated to the sum of theirs, not the first column's.
    truncate:
      spanningCellConfig.truncate ??
      columnsConfig.slice(topLeft.col, bottomRight.col + 1).reduce((total, column) => {
        return total + (column.truncate ?? Number.POSITIVE_INFINITY);
      }, 0),
  };

  return {...cellConfig,
    bottomRight,
    topLeft};
};
