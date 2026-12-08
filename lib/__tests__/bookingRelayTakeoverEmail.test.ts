/**
 * Run: npx --yes tsx --test lib/__tests__/bookingRelayTakeoverEmail.test.ts
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildBookingRelayTakeoverToClientHtml,
  getBookingRelayTakeoverSubject,
  normalizeRelayEmailLocale,
} from '../bookingRelayTakeoverEmail'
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
