import { createInteractionCommand } from '../../services/roleplay/command.js';

export default createInteractionCommand({
  name: 'poseer',
  aliases: ['possess'],
  category: 'nsfw',
  emoji: '😈',
  cost: 100,
  kind: 'nsfw',
});
