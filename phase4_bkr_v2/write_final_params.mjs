#!/usr/bin/env node
// Ghi cấu hình cuối BKR v2 (T1 theo từng mẫu + T2 contextual + refine v2 có prior) ra results/phase4/final_params.json
import { writeResults } from '../common/util.mjs';
import { finalParams } from './configs.mjs';
writeResults('phase4', 'final_params', { json: { params: finalParams() } });
