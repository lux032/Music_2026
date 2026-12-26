import wrappedJson from './wrapped_2026.json';
import telemetryJson from './telemetry_2026.json';
import type { TelemetryData, WrappedData } from '../types/wrapped';

export const wrappedData = wrappedJson as unknown as WrappedData;
export const telemetryData = telemetryJson as unknown as TelemetryData;
