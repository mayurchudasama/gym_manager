export type DeviceIntegrity = {compromised: boolean; reasons: string[]};
export function inspectDeviceIntegrity(): DeviceIntegrity { return {compromised: false, reasons: []}; }
export const enforceDeviceIntegrity = inspectDeviceIntegrity;
