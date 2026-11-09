import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TabsScrollDirective } from './tabs-scroll.directive';

@Component({
  imports: [TabsScrollDirective],
  template: `
    <div class="tabs">
      @for (t of [1, 2, 3]; track t) {
        <button class="tabs__tab" [class.tabs__tab--on]="on() === t">{{ t }}</button>
      }
    </div>`,
})
class HostComponent {
  readonly on = signal(1);
}

describe('TabsScrollDirective', () => {
  function setup(overflowing: boolean) {
    const fixture = TestBed.createComponent(HostComponent);
    const bar = fixture.nativeElement.querySelector('.tabs') as HTMLElement;
    // jsdom ne fait aucune mise en page : on simule une barre plus large que son cadre (ou non).
    Object.defineProperty(bar, 'scrollWidth', { configurable: true, value: overflowing ? 900 : 300 });
    Object.defineProperty(bar, 'clientWidth', { configurable: true, value: 300 });
    const calls: string[] = [];
    // Les onglets n'existent qu'après le premier rendu : on observe l'appel sur le prototype (jsdom n'a pas scrollIntoView).
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      calls.push(this.textContent ?? '');
    };
    return { fixture, calls };
  }

  afterEach(() => delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView);

  it("ramène l'onglet actif en vue quand la barre déborde, et seulement quand il change", () => {
    const { fixture, calls } = setup(true);
    fixture.detectChanges();
    expect(calls).toEqual(['1']);
    fixture.detectChanges();
    expect(calls).toEqual(['1']);
    fixture.componentInstance.on.set(3);
    fixture.detectChanges();
    expect(calls).toEqual(['1', '3']);
  });

  it('ne fait rien quand tous les onglets tiennent', () => {
    const { fixture, calls } = setup(false);
    fixture.detectChanges();
    fixture.componentInstance.on.set(2);
    fixture.detectChanges();
    expect(calls).toEqual([]);
  });
});
