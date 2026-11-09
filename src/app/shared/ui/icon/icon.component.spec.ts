import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NAV_ITEMS } from '../../../core/navigation/nav.config';
import { ICON_MAP } from './icon-map';
import { IconComponent } from './icon.component';

@Component({ imports: [IconComponent], template: '<mc-icon [name]="name"></mc-icon>' })
class Host {
  name = 'add';
}

describe('IconComponent', () => {
  function render(name: string): HTMLElement {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.name = name;
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('i') as HTMLElement;
  }

  const classes = (name: string) => render(name).className.split(' ').sort();

  it('affiche l’icône Font Awesome solide correspondant au nom sémantique', () => {
    expect(classes('add')).toEqual(['fa-plus', 'fas']);
  });

  it('affiche le style régulier pour les entrées « r: »', () => {
    expect(classes('check_box_outline_blank')).toEqual(['fa-square', 'far']);
  });

  it('retombe sur un point d’interrogation pour un nom inconnu (sans planter)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(classes('nom_inconnu_xyz')).toEqual(['fa-question', 'fas']);
    warn.mockRestore();
  });

  it('chaque icône de la navigation a une correspondance', () => {
    const missing = NAV_ITEMS.map((i) => i.icon).filter((name) => !(name in ICON_MAP));
    expect(missing).toEqual([]);
  });
});
