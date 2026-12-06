import { Component, effect, inject, input, output, signal, ViewEncapsulation } from '@angular/core';
import { Field, form, maxLength, required } from '@angular/forms/signals';
import { RouterModule } from '@angular/router';
import { AttachmentType } from 'app/entities/enumerations/attachment-type.model';
import { IFile } from 'app/entities/models/nk-file.model';
import { IPost, IPostDTO } from 'app/entities/models/nk-post.model';
import { ChannelService } from 'app/entities/nk-channel/nk-channel.service';
import { FilePickerComponent } from 'app/entities/nk-file/file-picker/file-picker.component';
import { ImageViewerComponent } from 'app/entities/nk-file/image-viewer/image-viewer.component';
import { AlertService } from 'app/shared/alert/alert.service';
import { fadeInOutDown400ms } from 'app/shared/animations/fade-in-out.animation';
import { ChannelInitialsPipe } from 'app/shared/pipes/channel-initials.pipe';
import SharedModule from 'app/shared/shared.module';
import { finalize } from 'rxjs/operators';
import { PostService } from './../nk-post.service';

const initPost: IPost = {
  id: null,
  content: '',
  visible: true,
  files: [],
};

@Component({
  standalone: true,
  selector: 'app-post-update',
  templateUrl: './nk-post-update.component.html',
  imports: [
    RouterModule,
    Field,
    SharedModule,
    FilePickerComponent,
    ImageViewerComponent,
    ChannelInitialsPipe,
  ],
  animations: [fadeInOutDown400ms],
  encapsulation: ViewEncapsulation.None, // Disable encapsulation
})
export class PostUpdateComponent {
  post = input<IPost | IPostDTO>(); // The post to edit, provided as an input property.
  replyTo = input<IPostDTO>(null); // The post this post is replying to, if any (used for context in replies)
  onsaved = output<IPostDTO>(); // Event emitted when the post is successfully saved.
  oncancel = output<void>(); // Event emitted when the user cancels the edit operation.
  protected postSig = signal<IPostDTO>(null);

  // readonly dialog = inject(MatDialog);
  private postService = inject(PostService);
  private alertService = inject(AlertService);
  protected isSaving = signal(false);
  protected deletedFiles: IFile[] = [];
  selectedFiles = signal<IFile[]>([]);
  activeChannel = inject(ChannelService).channel;
  expandedIndexes: Set<number> = new Set<number>();
  showDialog = signal(false);

  protected postModel = signal<IPost>(initPost);

  protected postForm = form(this.postModel, (p) => {
    required(p.content, { message: 'ngelmakTranslation.entities.post.update.content.required' });
    maxLength(p.content, 10000, {
      message: 'ngelmakTranslation.entities.post.update.content.maxLength',
    });
  });

  constructor() {
    effect(() => {
      const post = this.post();
      if (post) {
        this.selectedFiles.set(post.files || []);
        this.postModel.update(() => ({
          id: post.id,
          content: post.content,
          visible: post.visible,
          files: [],
        }));
      }
    });
  }

  publishPost(): void {
    this.isSaving.set(true);
    const post: IPost = { ...this.postModel() }; // Create a copy of the post model to modify before sending to backend
    if (this.replyTo()) {
      post.replyTo = { id: this.replyTo().id } as IPost; // Only ID is needed for replyTo when sending to backend
    }

    post.content = post.content.trim();
    const newMedias = this.selectedFiles().filter((file) => file.id == null);
    const covers = newMedias.map((media) => media.cover);

    if (post.id !== null) {
      const deletedFiles = this.deletedFiles.map((file) => ({
        id: file.id,
        url: file.url,
      }));

      this.subscribeToSaveResponse(this.postService.update(post, deletedFiles, newMedias, covers));
    } else {
      this.subscribeToSaveResponse(this.postService.create(post, newMedias, covers));
    }
  }

  private subscribeToSaveResponse(result): void {
    result.pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: (res) => {
        this.alertService.addAlert({
          type: 'success',
          translationKey: this.post()?.id
            ? 'ngelmakTranslation.entities.post.update.alerts.updated'
            : 'ngelmakTranslation.entities.post.update.alerts.created',
          message: 'Publié avec succès.',
        });
        this.postForm().reset({ ...initPost }); // reset post values.
        this.selectedFiles.set([]); // Clear selected files.
        this.onsaved.emit(res.body);
        this.showDialog.set(false);
      },
      error: (error) => {
        this.alertService.addAlert({
          type: 'error',
          translationKey: 'ngelmakTranslation.entities.post.update.alerts.error',
          message: "Une erreur s'est produite lors de l'enregistrement.",
        });
      },
    });
  }

  addFiles(newFiles: IFile[]): void {
    this.selectedFiles.update((files) => {
      newFiles.forEach((f) => files.push(f));
      return newFiles;
    });
  }

  removeFile(idx: number): void {
    const file = this.selectedFiles()[idx];
    if (file.type == AttachmentType.IMAGE) {
      URL.revokeObjectURL(file.url);
    }
    this.selectedFiles().splice(idx, 1);
    if (file.id) {
      this.deletedFiles.push(file);
    }
  }

  toggleVisibility(): void {
    this.postModel.update((value) => ({ ...value, visible: !this.postModel().visible }));
  }

  /**
   * Returns the placeholder text for the content textarea based on the current state.
   */
  get placeholder(): string {
    if (this.post()?.id)
      return 'ngelmakTranslation.entities.post.update.content.onUpdatePlaceholder';
    if (this.replyTo()) return 'ngelmakTranslation.entities.post.update.content.onReplyPlaceholder';
    return 'ngelmakTranslation.entities.post.update.content.placeholder';
  }
}
