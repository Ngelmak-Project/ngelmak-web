import { IChannel, IChannelDTO } from './nk-channel.model';
import { IPost, IPostDTO } from './nk-post.model';

export interface IReaction {
  id?: number;
  post?: IPost;
  channel?: IChannel;
  emoji?: string;
}

export interface IReactionSummaryDTO {
  counts?: Map<string, number>;
  reactedByCurrentUser?: string;
  reactionId?: number;
}

export interface IReactionDTO {
  id?: number;
  post?: IPostDTO;
  channel?: IChannelDTO;
  emoji?: string;
}

