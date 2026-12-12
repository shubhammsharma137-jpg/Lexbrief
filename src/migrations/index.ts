import * as migration_20261212_124429_initial_schema from './20261212_124429_initial_schema';
import * as migration_20261212_152450_content_model from './20261212_152450_content_model';
import * as migration_20261212_153829_judgment_source from './20261212_153829_judgment_source';

export const migrations = [
  {
    up: migration_20261212_124429_initial_schema.up,
    down: migration_20261212_124429_initial_schema.down,
    name: '20261212_124429_initial_schema',
  },
  {
    up: migration_20261212_152450_content_model.up,
    down: migration_20261212_152450_content_model.down,
    name: '20261212_152450_content_model',
  },
  {
    up: migration_20261212_153829_judgment_source.up,
    down: migration_20261212_153829_judgment_source.down,
    name: '20261212_153829_judgment_source'
  },
];
