import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NotificationBellComponent } from './notification-bell.component';

const LIST = {
  unread: 2,
  items: [
    { id: 1, kind: 'planning_publie', title: 'Planning de Novembre 2026 publié', body: null, link: '/rh/mes-absences', read: false, when: '02/11/2026 09:40' },
    { id: 2, kind: 'absence_decidee', title: 'Absence validée', body: 'Votre demande est validée.', link: null, read: false, when: '02/11/2026 09:50' },
  ],
};

describe('NotificationBellComponent', () => {
  let http: HttpTestingController;
  let bell: { unread: () => number; open: () => boolean; toggle: () => void; openItem: (n: (typeof LIST.items)[number]) => void; readAll: () => void };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    bell = TestBed.createComponent(NotificationBellComponent).componentInstance as unknown as typeof bell;
    http.expectOne('/api/me/notifications').flush(LIST);
  });

  afterEach(() => http.verify());

  it('affiche le nombre de notifications non lues du compte connecté', () => {
    expect(bell.unread()).toBe(2);
  });

  it("ouvrir une notification la marque lue, recharge la liste et suit son lien", () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    bell.openItem(LIST.items[0]);
    const read = http.expectOne('/api/me/notifications/1/read');
    expect(read.request.method).toBe('POST');
    read.flush(null);
    http.expectOne('/api/me/notifications').flush({ unread: 1, items: LIST.items });
    expect(navigate).toHaveBeenCalledWith('/rh/mes-absences');
    expect(bell.unread()).toBe(1);
  });

  it('« tout marquer comme lu » vide la pastille', () => {
    bell.readAll();
    http.expectOne('/api/me/notifications/read-all').flush(null);
    http.expectOne('/api/me/notifications').flush({ unread: 0, items: LIST.items.map((i) => ({ ...i, read: true })) });
    expect(bell.unread()).toBe(0);
  });
});
