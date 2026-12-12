import * as migration_20261212_124429_initial_schema from './20261212_124429_initial_schema'

export const migrations = [
  {
    up: migration_20261212_124429_initial_schema.up,
    down: migration_20261212_124429_initial_schema.down,
    name: '20261212_124429_initial_schema',
  },
]
