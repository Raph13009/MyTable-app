/**
 * Run: npx --yes tsx --test lib/__tests__/bookingRelayTakeoverEmail.test.ts
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildBookingRelayTakeoverToClientHtml,
  buildRelayTakeoverOpsHtml,
  getBookingRelayTakeoverSubject,
  normalizeRelayEmailLocale,
} from '../bookingRelayTakeoverEmail'
import { stripChefFacingNotes } from '../manualReassign'
import { emailSubjects, emailTemplates } from '../email'

describe('bookingRelayTakeoverEmail', () => {
  it('normalizes locale to fr by default', () => {
    assert.equal(normalizeRelayEmailLocale(undefined), 'fr')
    assert.equal(normalizeRelayEmailLocale('en'), 'en')
    assert.equal(normalizeRelayEmailLocale('de'), 'fr')
  })

  it('uses the client-approved French subject and body', () => {
    assert.equal(
      getBookingRelayTakeoverSubject('fr'),
      'Nous prenons le relais pour votre demande !'
    )
    const html = buildBookingRelayTakeoverToClientHtml('Camille', 'https://example.com', 'fr')
    assert.match(html, /Bonjour Camille,/)
    assert.match(html, /Nous revenons vers vous concernant votre demande\./)
    assert.match(
      html,
      /Le chef que vous aviez initialement choisi n'est malheureusement plus disponible à cette date\./
    )
    assert.match(
      html,
      /Pas d'inquiétude, notre équipe prend le relais et se mobilise dès maintenant pour vous trouver un autre chef qui correspond pleinement à vos envies, à vos besoins et à votre budget\./
    )
    assert.match(
      html,
      /Nous allons sélectionner jusqu'à deux profils adaptés à votre projet afin de vous permettre d'avancer sereinement dans la préparation de votre événement\./
    )
    assert.match(html, /Nous revenons vers vous au plus vite !/)
    assert.doesNotMatch(html, /délai raisonnable/)
    assert.doesNotMatch(html, /D['’]autres Chefs à proximité/)
  })

  it('provides a coherent English subject and body', () => {
    assert.equal(getBookingRelayTakeoverSubject('en'), "We're taking over your request!")
    const html = buildBookingRelayTakeoverToClientHtml('Camille', 'https://example.com', 'en')
    assert.match(html, /Hello Camille,/)
    assert.match(html, /We're getting back to you about your request\./)
    assert.match(
      html,
      /The chef you initially chose is unfortunately no longer available on that date\./
    )
    assert.match(html, /Don't worry — our team is taking over/)
    assert.match(html, /We'll select up to two profiles/)
    assert.match(html, /We'll get back to you as soon as possible!/)
  })

  it('adds meal, guests and budget on the ops alert without dropping the existing lines', () => {
    const html = buildRelayTakeoverOpsHtml({
      bookingId: '453ba69e-5e3b-407d-b61b-6e8ea2c39a6e',
      clientLabel: 'Tabet Nora',
      clientEmail: 'tabet.nora34@gmail.com',
      city: 'Marseille',
      bookingDate: '2026-12-31',
      mealTimeLabel: 'Dîner',
      guestsLabel: '10',
      totalBudgetLabel: '700.00 €',
    })
    assert.match(html, /Fin de chaîne chefs/)
    assert.match(html, /Ville:<\/strong> Marseille/)
    assert.match(html, /Date:<\/strong> 2026-12-31/)
    assert.match(html, /Moment du repas:<\/strong> Dîner/)
    assert.match(html, /Nombre de convives:<\/strong> 10/)
    assert.match(html, /Budget total:<\/strong> 700\.00 €/)
    assert.match(html, /sélectionner jusqu'à 2 profils/)
  })

  it('hides the internal reassignment note from chef-facing text', () => {
    assert.equal(
      stripChefFacingNotes(
        '[[mt:reassign]]\nReprise admin depuis 453ba69e-5e3b-407d-b61b-6e8ea2c39a6e\nAllergie aux noix'
      ),
      'Allergie aux noix'
    )
  })

  it('hides the locale marker from conversation openings', () => {
    assert.equal(
      stripChefFacingNotes('[[mt:lang:en]]\nBonjour, nous serons cinq personnes'),
      'Bonjour, nous serons cinq personnes'
    )
  })

  it('keeps emailSubjects / legacy refused templates aligned on the relay copy', () => {
    assert.equal(
      emailSubjects.bookingRelayTakeoverToClient,
      'Nous prenons le relais pour votre demande !'
    )
    assert.equal(
      emailSubjects.bookingRefusedNearbyChefsToClient,
      'Nous prenons le relais pour votre demande !'
    )
    const viaLegacyNearby = emailTemplates.bookingRefusedNearbyChefsToClient(
      'Léa',
      'Chef',
      [{ name: 'X', profileUrl: 'https://example.com', cuisineStyle: null }],
      'https://example.com'
    )
    assert.match(viaLegacyNearby, /Le chef que vous aviez initialement choisi/)
    assert.doesNotMatch(viaLegacyNearby, /Bonne nouvelle : d'autres Chefs/)
  })
})
