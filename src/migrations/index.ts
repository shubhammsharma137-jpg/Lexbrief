import * as migration_20261212_124429_initial_schema from './20261212_124429_initial_schema';
import * as migration_20261212_152450_content_model from './20261212_152450_content_model';
import * as migration_20261212_153829_judgment_source from './20261212_153829_judgment_source';
import * as migration_20261212_155138_judgment_presiding from './20261212_155138_judgment_presiding';
import * as migration_20261212_170000_search_index from './20261212_170000_search_index';
import * as migration_20261212_180000_reader_auth_library from './20261212_180000_reader_auth_library';
import * as migration_20261212_190000_consent_events from './20261212_190000_consent_events';
import * as migration_20261212_200000_daily_fetch from './20261212_200000_daily_fetch';
import * as migration_20261214_160108_paragraph_page from './20261214_160108_paragraph_page';
import * as migration_20261214_162001_ai_settings_audio_languages from './20261214_162001_ai_settings_audio_languages';
import * as migration_20261215_091836_ai_drafting from './20261215_091836_ai_drafting';
import * as migration_20261215_111222_browse_tabs from './20261215_111222_browse_tabs';
import * as migration_20261215_113022_judge_portraits from './20261215_113022_judge_portraits';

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
    name: '20261212_153829_judgment_source',
  },
  {
    up: migration_20261212_155138_judgment_presiding.up,
    down: migration_20261212_155138_judgment_presiding.down,
    name: '20261212_155138_judgment_presiding',
  },
  {
    up: migration_20261212_170000_search_index.up,
    down: migration_20261212_170000_search_index.down,
    name: '20261212_170000_search_index',
  },
  {
    up: migration_20261212_180000_reader_auth_library.up,
    down: migration_20261212_180000_reader_auth_library.down,
    name: '20261212_180000_reader_auth_library',
  },
  {
    up: migration_20261212_190000_consent_events.up,
    down: migration_20261212_190000_consent_events.down,
    name: '20261212_190000_consent_events',
  },
  {
    up: migration_20261212_200000_daily_fetch.up,
    down: migration_20261212_200000_daily_fetch.down,
    name: '20261212_200000_daily_fetch',
  },
  {
    up: migration_20261214_160108_paragraph_page.up,
    down: migration_20261214_160108_paragraph_page.down,
    name: '20261214_160108_paragraph_page',
  },
  {
    up: migration_20261214_162001_ai_settings_audio_languages.up,
    down: migration_20261214_162001_ai_settings_audio_languages.down,
    name: '20261214_162001_ai_settings_audio_languages',
  },
  {
    up: migration_20261215_091836_ai_drafting.up,
    down: migration_20261215_091836_ai_drafting.down,
    name: '20261215_091836_ai_drafting',
  },
  {
    up: migration_20261215_111222_browse_tabs.up,
    down: migration_20261215_111222_browse_tabs.down,
    name: '20261215_111222_browse_tabs',
  },
  {
    up: migration_20261215_113022_judge_portraits.up,
    down: migration_20261215_113022_judge_portraits.down,
    name: '20261215_113022_judge_portraits'
  },
];
