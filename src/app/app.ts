import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastComponent } from './shared/ui/toast/toast.component';
import { UpdateBannerComponent } from './shared/ui/update-banner/update-banner.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastComponent, UpdateBannerComponent],
  templateUrl: './app.html',
})
export class App {}
