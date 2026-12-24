import {Profiler, type PropsWithChildren} from 'react'; import {logger} from '../shared/logging/logger';
const SLOW_RENDER_MS = 16;
export function RenderProfiler({id, children}: PropsWithChildren<{id: string}>) { if (!__DEV__) return children; return <Profiler id={id} onRender={(name, phase, actualDuration) => { if (actualDuration > SLOW_RENDER_MS) logger.warn('Slow React render', {name, phase, actualDuration, budgetMs: SLOW_RENDER_MS}); }}>{children}</Profiler>; }
