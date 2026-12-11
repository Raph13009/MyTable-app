import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildBookingAcceptedToClientHtml,
  buildChatLoginUrl,
  getBookingAcceptedSubject,
  resolveBookingAcceptedVariant,
  resolveChefGalleryUrls,
  resolveChefPortraitText,
} from '@/lib/bookingAcceptedEmail'
import { GLOBAL_BOOKING_MARKER } from '@/lib/globalBooking'
import { MANUAL_REASSIGN_MARKER } from '@/lib/manualReassign'

describe('bookingAcceptedEmail branching', () => {
  it('uses simple variant for personal requests', () => {
    assert.equal(resolveBookingAcceptedVariant('Hello chef'), 'simple')
    assert.equal(resolveBookingAcceptedVariant(null), 'simple')
  })

  it('uses accept variant for global requests', () => {
    assert.equal(resolveBookingAcceptedVariant(`${GLOBAL_BOOKING_MARKER}\nnote`), 'accept')
  })

  it('uses manual variant for admin reassign', () => {
    assert.equal(resolveBookingAcceptedVariant(`${MANUAL_REASSIGN_MARKER}\nnote`), 'manual')
  })

  it('manual reassign uses the chef presentation frame', () => {
    assert.equal(getBookingAcceptedSubject('manual', 'fr'), 'Un chef est disponible pour votre événement !')
    const html = buildBookingAcceptedToClientHtml(
      'Nora',
      'Camille',
      'Martin',
      'https://app.example/chat/conv-123',
      'https://app.example',
      {
        variant: 'manual',
        locale: 'fr',
        profilePicture: 'https://cdn.example/avatar.jpg',
        portraitText: 'Cuisine du marché.',
        galleryUrls: ['https://cdn.example/dish1.jpg'],
      }
    )
    assert.match(html, /Un chef est disponible pour votre événement !/)
    assert.match(html, /Chef <strong>Camille<\/strong> est disponible pour vous accompagner/)
    assert.match(html, /Portrait de Camille/)
    assert.match(html, /Cuisine du marché\./)
    assert.match(html, /avatar\.jpg/)
    assert.match(html, /dish1\.jpg/)
    assert.match(html, /Échanger avec le chef/)
    assert.doesNotMatch(html, /nous avons trouvé un chef/i)
  })
})

describe('bookingAcceptedEmail portrait + gallery', () => {
  it('resolves portrait text by locale with fallback', () => {
    assert.equal(
      resolveChefPortraitText({ portrait_fr: 'Portrait FR', portrait_en: 'Portrait EN' }, 'fr'),
      'Portrait FR'
    )
    assert.equal(
      resolveChefPortraitText({ portrait_fr: 'Portrait FR', portrait_en: 'Portrait EN' }, 'en'),
      'Portrait EN'
    )
    assert.equal(
      resolveChefPortraitText({ portrait_fr: 'Portrait FR', portrait_en: null }, 'en'),
      'Portrait FR'
    )
    assert.equal(resolveChefPortraitText({ portrait_fr: null, portrait_en: null }, 'fr'), null)
  })

  it('filters and caps gallery urls', () => {
    assert.deepEqual(
      resolveChefGalleryUrls([' https://a.jpg ', '', 'https://a.jpg', 'https://b.jpg', 'https://c.jpg', 'https://d.jpg', 'https://e.jpg'], 4),
      ['https://a.jpg', 'https://b.jpg', 'https://c.jpg', 'https://d.jpg']
    )
    assert.deepEqual(resolveChefGalleryUrls(null), [])
  })
})

describe('bookingAcceptedEmail templates', () => {
  const chatUrl = 'https://app.example/chat/conv-123'
  const baseUrl = 'https://app.example'

  it('builds chat login deep-link', () => {
    assert.equal(
      buildChatLoginUrl(chatUrl, baseUrl),
      'https://app.example/login?next=%2Fchat%2Fconv-123'
    )
  })

  it('personal / simple: no portrait heading, no gallery, CTA to chat', () => {
    const html = buildBookingAcceptedToClientHtml(
      'Alice',
      'Jean',
      'Dupont',
      chatUrl,
      baseUrl,
      { variant: 'simple', locale: 'fr' }
    )
    assert.match(html, /Réservation acceptée/)
    assert.match(html, /Chef <strong>Jean Dupont<\/strong>/)
    assert.doesNotMatch(html, /Portrait de/)
    assert.doesNotMatch(html, /dish\.jpg/)
    assert.match(html, /Échanger avec le chef/)
    assert.match(html, /login\?next=%2Fchat%2Fconv-123/)
    assert.doesNotMatch(html, /<img[^>]+portrait/i)
  })

  it('global / accept: renders portrait text (not as image) + gallery + subject copy', () => {
    const html = buildBookingAcceptedToClientHtml(
      'Alice',
      'Jean',
      'Dupont',
      chatUrl,
      baseUrl,
      {
        variant: 'accept',
        locale: 'fr',
        profilePicture: 'https://cdn.example/avatar.jpg',
        portraitText: 'Passionné de cuisine du marché.',
        galleryUrls: ['https://cdn.example/dish1.jpg', 'https://cdn.example/dish2.jpg'],
      }
    )
    assert.match(html, /Un chef est disponible pour votre événement !/)
    assert.match(html, /Chef <strong>Jean<\/strong> est disponible/)
    assert.match(html, /Portrait de Jean/)
    assert.match(html, /Passionné de cuisine du marché\./)
    assert.doesNotMatch(html, /<img[^>]+Passionné/)
    assert.match(html, /avatar\.jpg/)
    assert.match(html, /dish1\.jpg/)
    assert.match(html, /Échanger avec le chef/)
    assert.match(html, /login\?next=%2Fchat%2Fconv-123/)
  })

  it('omits missing portrait and gallery sections gracefully', () => {
    const html = buildBookingAcceptedToClientHtml(
      'Bob',
      'Marie',
      '',
      chatUrl,
      baseUrl,
      { variant: 'accept', locale: 'fr', profilePicture: null, portraitText: null, galleryUrls: [] }
    )
    assert.doesNotMatch(html, /Portrait de/)
    assert.match(html, /Chef <strong>Marie<\/strong> est disponible/)
    assert.match(html, /Échanger avec le chef/)
  })

  it('renders English copy for global and simple', () => {
    const globalHtml = buildBookingAcceptedToClientHtml(
      'Alice',
      'Jean',
      '',
      chatUrl,
      baseUrl,
      {
        variant: 'accept',
        locale: 'en',
        portraitText: 'Market-driven cuisine.',
      }
    )
    assert.match(globalHtml, /A chef is available for your event!/)
    assert.match(globalHtml, /Portrait of Jean/)
    assert.match(globalHtml, /Chat with the chef/)
    assert.match(globalHtml, /lang="en"/)

    const simpleHtml = buildBookingAcceptedToClientHtml(
      'Alice',
      'Jean',
      'Dupont',
      chatUrl,
      baseUrl,
      { variant: 'simple', locale: 'en' }
    )
    assert.match(simpleHtml, /Booking accepted/)
    assert.match(simpleHtml, /Chat with the chef/)
    assert.equal(getBookingAcceptedSubject('simple', 'en'), 'Booking accepted')
    assert.equal(getBookingAcceptedSubject('accept', 'en'), 'A chef is available for your event!')
  })
})
