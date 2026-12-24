import {useEffect, type PropsWithChildren} from 'react'; import {initializeCertificatePinning} from './certificate-pinning'; import {enforceDeviceIntegrity} from './device-integrity';
export function SecurityBootstrap({children}: PropsWithChildren) { useEffect(() => { enforceDeviceIntegrity(); void initializeCertificatePinning(); }, []); return children; }
