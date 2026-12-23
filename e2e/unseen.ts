// Pages whose 3D picture no test looks at, in tests that open several at once (Chain 1).
import type { Page } from '@playwright/test';

/**
 * Turns WebGL's draw commands off for every document `page` opens from now on. Everything else
 * stays real: frames, simulation, network, meshing, uploads, Three.js' counted draw calls, the
 * screens. Pages that all rasterize in software take each other's time: the fourth took 30 s to
 * load instead of 5, and tests ran past their limits on a slow runner.
 */
export async function skipDrawing(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    gl.drawArrays = () => undefined;
    gl.drawElements = () => undefined;
    gl.drawArraysInstanced = () => undefined;
    gl.drawElementsInstanced = () => undefined;
  });
}
