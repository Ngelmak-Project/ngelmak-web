import { IFileDTO } from './nk-file.model';
import { IChannelDTO } from './nk-channel.model';
import { Status } from 'app/entities/enumerations/status.model';
import { IChannel } from 'app/entities/models/nk-channel.model';
import { IComment } from 'app/entities/models/nk-comment.model';
import { IFile } from 'app/entities/models/nk-file.model';
import { IReactionDTO } from './nk-reaction.model';

export interface IPost {
  id?: number | null;
  keywords?: string | null;
  createdAt?: Date | null;
  commentCount?: number;
  lastUpdate?: Date | null;
  visible?: boolean;
  content?: string | null;
  status?: keyof typeof Status | null;
  channel?: IChannel | null;
  replyTo?: IPost | null;
  files?: IFile[];
  comments?: IComment[];
}

export interface IPostDTO {
  id?: number;
  content?: string;
  createdAt?: Date;
  lastUpdate?: Date;
  visible?: boolean;
  status?: Status;
  commentCount?: number;
  replyTo?: IPostDTO;
  channel?: IChannelDTO;
  files?: IFileDTO[];
  reactions?: IReactionDTO[];
}

export interface IFeedPageDTO {
  content: IPostDTO[];
  sessionKey: string;
  windowStart: Date;
  number: number;
  sorts: string[];
}

interface ActiveChannel {
  id?: number;
	name?: String;
	identifier?: String;
	avatar?: String;
	banner?: String;
	description?: String;
	postCount?: number;
}

export interface ITrending {
  topActiveChannels?: ActiveChannel[];
  trendingPosts?: IPostDTO[];
  mostEngagedPosts?: IPostDTO[];
}
