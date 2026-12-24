import { describe, expect, it } from 'vitest'

import { BRANDING_ASSET_BASE, resolveBrandingBase } from './branding-base'

describe('the branding base', () => {
  it('anchors the asset base to BASE_URL, not to a leading slash', () => {
    // Pages serves each edition from its own subpath.
    expect(BRANDING_ASSET_BASE).toBe(`${import.meta.env.BASE_URL}branding/`)
    // The page passes only its URL. Check the default used by those calls.
    const page = 'https://host.example/site/index.html'
    expect(resolveBrandingBase(page)).toBe(new URL(BRANDING_ASSET_BASE, page).href)
  })

  it('resolves the asset base against the page, for every hosting shape', () => {
    // Regression. The worker fetched a relocatable build's `./branding` against
    // its own script in `assets/`, so every asset 404'd and the job shipped
    // with no closing. The page is the only correct anchor.
    expect(resolveBrandingBase('http://localhost:5173/', '/branding/')).toBe(
      'http://localhost:5173/branding/',
    )
    expect(
      resolveBrandingBase(
        'https://djdaojones.github.io/UoN-Video-Finisher/',
        '/UoN-Video-Finisher/branding/',
      ),
    ).toBe('https://djdaojones.github.io/UoN-Video-Finisher/branding/')
    expect(
      resolveBrandingBase(
        'https://host.example/USER-FILES/1-user-site/media/index.html',
        './branding/',
      ),
    ).toBe('https://host.example/USER-FILES/1-user-site/media/branding/')
    // The flat Xerte package: the masters sit beside the page itself.
    expect(
      resolveBrandingBase('https://host.example/USER-FILES/1-user-site/media/index.html', './'),
    ).toBe('https://host.example/USER-FILES/1-user-site/media/')
  })
})
