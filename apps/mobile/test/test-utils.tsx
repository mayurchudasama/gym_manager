import {render, type RenderOptions} from '@testing-library/react-native'; import type {ReactElement} from 'react'; import {AppProviders} from '../src/app/providers/AppProviders';
export function renderWithProviders(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) { return render(ui, {wrapper: AppProviders, ...options}); }
export * from '@testing-library/react-native';
