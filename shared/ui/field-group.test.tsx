import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { FieldGroup } from './field-group'

it('FieldGroup is a group named by its legend and described by its one line of help, the fields after it', () => {
  expect(
    renderToStaticMarkup(
      <FieldGroup legend="Lines" help="Up to three." helpId="lines-help">
        <i>fields</i>
      </FieldGroup>,
    ),
  ).toBe('<fieldset class="field-group" aria-describedby="lines-help"><legend>Lines</legend><p class="help" id="lines-help">Up to three.</p><i>fields</i></fieldset>')
})

it('FieldGroup without help is described by nothing', () => {
  expect(
    renderToStaticMarkup(
      <FieldGroup legend="Logos">
        <i>fields</i>
      </FieldGroup>,
    ),
  ).toBe('<fieldset class="field-group"><legend>Logos</legend><i>fields</i></fieldset>')
})
