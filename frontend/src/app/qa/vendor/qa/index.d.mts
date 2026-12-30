export interface QaControl {
  readonly id: string;
  readonly type: 'button' | 'text' | 'link' | 'interaction-scope';
  readonly label: string;
}
export interface QaPage {
  readonly id: string;
  readonly path: string;
  readonly title: string;
  readonly controls: readonly QaControl[];
}
export interface QaConfig {
  readonly enabled: boolean;
  readonly origin: string;
  readonly portal: string;
  readonly project: string;
  readonly pages: readonly QaPage[];
}
/** Mount after navigation, dispose before leaving this screen. Safe during SSR. */
export declare function mountQa(config: QaConfig): () => void;
export declare function reportUrl(
  config: QaConfig,
  location: Pick<Location, 'origin' | 'pathname' | 'search' | 'hash'>,
  width: number,
  target?: string,
): string | null;
