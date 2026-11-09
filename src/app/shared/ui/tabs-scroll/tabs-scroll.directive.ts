import { AfterViewChecked, Directive, ElementRef, inject } from '@angular/core';

/**
 * Sur une barre d'onglets `.tabs` plus large que l'écran, ramène l'onglet actif en vue quand il change
 * (sans faire défiler la page). Rien ne se passe quand la barre tient en entier.
 */
@Directive({ selector: '.tabs' })
export class TabsScrollDirective implements AfterViewChecked {
  private readonly bar = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private last: Element | null = null;

  ngAfterViewChecked(): void {
    const active = this.bar.querySelector('.tabs__tab--on');
    if (!active || active === this.last) return;
    this.last = active;
    if (this.bar.scrollWidth > this.bar.clientWidth) active.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }
}
