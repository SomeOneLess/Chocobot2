import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'cachetear',
  aliases: ['slapnsfw'],
  category: 'nsfw',
  emoji: '👋',
  cost: 100,
  kind: 'nsfw',
});
