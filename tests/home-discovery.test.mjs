import test from 'node:test';
import assert from 'node:assert/strict';
import { filterDiscovery, zimbabweToday, discoveryHref } from '../lib/home-discovery.ts';
const defaults = { city: '', query: '', category: 'all', date: 'upcoming' };
const base = { city: 'Harare', title: 'Live music', venue: 'City Hall', category: 'music', description: 'An evening out', tags: ['jazz'], featured: false, attendees: 0 };
const events = ['2026-10-15', '2026-10-16', '2026-10-23', '2026-10-24'].map(dateISO => ({ ...base, dateISO }));
test('homepage excludes past events and respects today and next seven days', () => {
  assert.equal(filterDiscovery(events, defaults, '2026-10-16').length, 3);
  assert.equal(filterDiscovery(events, { ...defaults, date: 'today' }, '2026-10-16').length, 1);
  assert.equal(filterDiscovery(events, { ...defaults, date: 'this_week' }, '2026-10-16').length, 2);
});
test('discovery uses Zimbabwe calendar dates at midnight boundaries', () => {
  assert.equal(zimbabweToday(new Date('2026-10-15T22:30:00Z')), '2026-10-16');
});
test('city, category and text filters combine without changing source events', () => {
  assert.equal(filterDiscovery(events, { ...defaults, city: 'harare', query: ' JAZZ ', category: 'music' }, '2026-10-16').length, 3);
  assert.equal(filterDiscovery(events, { ...defaults, city: 'Bulawayo' }, '2026-10-16').length, 0);
  assert.equal(events.length, 4);
});
test('view-all links preserve the active homepage filters', () => {
  const url = new URL(discoveryHref({ city: 'Victoria Falls', query: 'Food & music', category: 'food', date: 'today' }), 'https://example.test');
  assert.equal(url.searchParams.get('city'), 'Victoria Falls');
  assert.equal(url.searchParams.get('q'), 'Food & music');
  assert.equal(url.searchParams.get('cat'), 'food');
  assert.equal(url.searchParams.get('date'), 'today');
});
