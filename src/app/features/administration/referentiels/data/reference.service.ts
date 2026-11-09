import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, switchMap } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { DevicePatch, DrugPatch, LabParamBody, OrganismBody, PractitionerBody, RefLab, RefStaff, RefFinance, RefHospital, RefPharmacy, TariffBody, RefImaging, RefTheatre, ReferenceListRow, RoomForm } from './reference.model';

/** Appels des écrans Référentiels (module de droits « referentiels »). */
@Injectable({ providedIn: 'root' })
export class ReferenceService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/reference`;

  lists(): Observable<ReferenceListRow[]> {
    return this.http.get<ReferenceListRow[]>(`${this.api}/lists`);
  }

  setList(key: string, value: string[] | string | Record<string, string>): Observable<ReferenceListRow[]> {
    return this.http.put<ReferenceListRow[]>(`${this.api}/lists`, { key, value });
  }

  resetList(key: string): Observable<ReferenceListRow[]> {
    return this.http.post<ReferenceListRow[]>(`${this.api}/lists/reset`, { key });
  }

  // ---- Hospitalisation : services, chambres, lits ----

  hospital(): Observable<RefHospital> {
    return this.http.get<RefHospital>(`${this.api}/hospital`);
  }

  addService(code: string, label: string): Observable<RefHospital> {
    return this.http.post<RefHospital>(`${this.api}/hospital/services`, { code, label });
  }

  renameService(id: number, label: string): Observable<RefHospital> {
    return this.http.put<RefHospital>(`${this.api}/hospital/services/${id}`, { label });
  }

  setServiceActive(id: number, active: boolean): Observable<RefHospital> {
    return this.http.post<RefHospital>(`${this.api}/hospital/services/${id}/active`, { active });
  }

  addRoom(form: RoomForm): Observable<RefHospital> {
    return this.http.post<RefHospital>(`${this.api}/hospital/rooms`, form);
  }

  renameRoom(service: string, from: string, to: string): Observable<RefHospital> {
    return this.http.put<RefHospital>(`${this.api}/hospital/rooms`, { service, from, to });
  }

  addBed(service: string, room: string, code: string): Observable<RefHospital> {
    return this.http.post<RefHospital>(`${this.api}/hospital/beds`, { service, room, code });
  }

  updateBed(id: number, patch: Partial<{ code: string; bed_type: string }>): Observable<RefHospital> {
    return this.http.put<RefHospital>(`${this.api}/hospital/beds/${id}`, patch);
  }

  setBedActive(id: number, active: boolean): Observable<RefHospital> {
    return this.http.post<RefHospital>(`${this.api}/hospital/beds/${id}/active`, { active });
  }

  deleteBed(id: number): Observable<RefHospital> {
    return this.http.delete<RefHospital>(`${this.api}/hospital/beds/${id}`);
  }

  // ---- Bloc opératoire : salles ----

  theatre(): Observable<RefTheatre> {
    return this.http.get<RefTheatre>(`${this.api}/theatre`);
  }

  addTheatreRoom(name: string): Observable<RefTheatre> {
    return this.http.post<RefTheatre>(`${this.api}/theatre`, { name });
  }

  renameTheatreRoom(id: number, name: string): Observable<RefTheatre> {
    return this.http.put<RefTheatre>(`${this.api}/theatre/${id}`, { name });
  }

  setTheatreRoomActive(id: number, active: boolean): Observable<RefTheatre> {
    return this.http.post<RefTheatre>(`${this.api}/theatre/${id}/active`, { active });
  }

  deleteTheatreRoom(id: number): Observable<RefTheatre> {
    return this.http.delete<RefTheatre>(`${this.api}/theatre/${id}`);
  }

  // ---- Imagerie : appareils ----

  imaging(): Observable<RefImaging> {
    return this.http.get<RefImaging>(`${this.api}/imaging`);
  }

  addDevice(body: DevicePatch & { code: string; name: string }): Observable<RefImaging> {
    return this.http.post<RefImaging>(`${this.api}/imaging`, body);
  }

  updateDevice(id: number, patch: DevicePatch): Observable<RefImaging> {
    return this.http.put<RefImaging>(`${this.api}/imaging/${id}`, patch);
  }

  setDeviceActive(id: number, active: boolean): Observable<RefImaging> {
    return this.http.post<RefImaging>(`${this.api}/imaging/${id}/active`, { active });
  }

  deleteDevice(id: number): Observable<RefImaging> {
    return this.http.delete<RefImaging>(`${this.api}/imaging/${id}`);
  }

  // ---- Pharmacie : magasins et produits ----

  pharmacy(): Observable<RefPharmacy> {
    return this.http.get<RefPharmacy>(`${this.api}/pharmacy`);
  }

  addStore(code: string, name: string): Observable<RefPharmacy> {
    return this.http.post<RefPharmacy>(`${this.api}/pharmacy/locations`, { code, name });
  }

  renameStore(id: number, name: string): Observable<RefPharmacy> {
    return this.http.put<RefPharmacy>(`${this.api}/pharmacy/locations/${id}`, { name });
  }

  setStoreActive(id: number, active: boolean): Observable<RefPharmacy> {
    return this.http.post<RefPharmacy>(`${this.api}/pharmacy/locations/${id}/active`, { active });
  }

  deleteStore(id: number): Observable<RefPharmacy> {
    return this.http.delete<RefPharmacy>(`${this.api}/pharmacy/locations/${id}`);
  }

  addDrug(body: DrugPatch & { name: string; forme: string; category: string }): Observable<RefPharmacy> {
    return this.http.post<RefPharmacy>(`${this.api}/pharmacy/drugs`, body);
  }

  updateDrug(id: number, patch: DrugPatch): Observable<RefPharmacy> {
    return this.http.put<RefPharmacy>(`${this.api}/pharmacy/drugs/${id}`, patch);
  }

  setDrugActive(id: number, active: boolean): Observable<RefPharmacy> {
    return this.http.post<RefPharmacy>(`${this.api}/pharmacy/drugs/${id}/active`, { active });
  }

  // ---- Finances : organismes, fournisseurs, tarifs ----

  finance(): Observable<RefFinance> {
    return this.http.get<RefFinance>(`${this.api}/finance`);
  }

  addOrganism(body: Required<OrganismBody>): Observable<RefFinance> {
    return this.http.post<RefFinance>(`${this.api}/finance/organisms`, body);
  }

  updateOrganism(id: number, body: OrganismBody): Observable<RefFinance> {
    return this.http.put<RefFinance>(`${this.api}/finance/organisms/${id}`, body);
  }

  setOrganismActive(id: number, active: boolean): Observable<RefFinance> {
    return this.http.post<RefFinance>(`${this.api}/finance/organisms/${id}/active`, { active });
  }

  addSupplier(name: string, phone: string | null): Observable<RefFinance> {
    return this.http.post<RefFinance>(`${this.api}/finance/suppliers`, { name, phone });
  }

  updateSupplier(id: number, body: Partial<{ name: string; phone: string | null }>): Observable<RefFinance> {
    return this.http.put<RefFinance>(`${this.api}/finance/suppliers/${id}`, body);
  }

  setSupplierActive(id: number, active: boolean): Observable<RefFinance> {
    return this.http.post<RefFinance>(`${this.api}/finance/suppliers/${id}/active`, { active });
  }

  addTariff(body: TariffBody & { code: string; label: string; category: string; price: number }): Observable<RefFinance> {
    return this.http.post<RefFinance>(`${this.api}/finance/tariffs`, body);
  }

  updateTariff(id: number, body: TariffBody): Observable<RefFinance> {
    return this.http.put<RefFinance>(`${this.api}/finance/tariffs/${id}`, body);
  }

  setTariffActive(id: number, active: boolean): Observable<RefFinance> {
    return this.http.post<RefFinance>(`${this.api}/finance/tariffs/${id}/active`, { active });
  }

  // ---- Laboratoire : examens et paramètres ----

  lab(): Observable<RefLab> {
    return this.http.get<RefLab>(`${this.api}/lab`);
  }

  addLabTest(body: { tariff_id: number; tube_label: string; tube_color: string; parameter: LabParamBody }): Observable<RefLab> {
    return this.http.post<RefLab>(`${this.api}/lab/tests`, body);
  }

  updateLabTest(id: number, body: Partial<{ tube_label: string; tube_color: string }>): Observable<RefLab> {
    return this.http.put<RefLab>(`${this.api}/lab/tests/${id}`, body);
  }

  addLabParameter(testId: number, body: LabParamBody): Observable<RefLab> {
    return this.http.post<RefLab>(`${this.api}/lab/tests/${testId}/parameters`, body);
  }

  updateLabParameter(id: number, body: LabParamBody): Observable<RefLab> {
    return this.http.put<RefLab>(`${this.api}/lab/parameters/${id}`, body);
  }

  setLabParameterActive(id: number, active: boolean): Observable<RefLab> {
    return this.http.post<RefLab>(`${this.api}/lab/parameters/${id}/active`, { active });
  }

  deleteLabParameter(id: number): Observable<RefLab> {
    return this.http.delete<RefLab>(`${this.api}/lab/parameters/${id}`);
  }

  /** Active ou désactive le tarif d'un examen (même règle que dans Finances : un tarif lu par l'application ne se désactive pas). */
  setLabTariffActive(tariffId: number, active: boolean): Observable<RefLab> {
    return this.http.post(`${this.api}/finance/tariffs/${tariffId}/active`, { active }).pipe(switchMap(() => this.lab()));
  }

  // ---- Personnel : praticiens et fiches ----

  staff(): Observable<RefStaff> {
    return this.http.get<RefStaff>(`${this.api}/staff`);
  }

  addPractitioner(body: PractitionerBody & { name: string; short_name: string; specialty: string }): Observable<RefStaff> {
    return this.http.post<RefStaff>(`${this.api}/staff/practitioners`, body);
  }

  updatePractitioner(id: number, body: PractitionerBody): Observable<RefStaff> {
    return this.http.put<RefStaff>(`${this.api}/staff/practitioners/${id}`, body);
  }

  setPractitionerActive(id: number, active: boolean): Observable<RefStaff> {
    return this.http.post<RefStaff>(`${this.api}/staff/practitioners/${id}/active`, { active });
  }

  updateStaffMember(id: number, body: Partial<{ function: string; service: string; status: string }>): Observable<RefStaff> {
    return this.http.put<RefStaff>(`${this.api}/staff/members/${id}`, body);
  }

  setStaffMemberActive(id: number, active: boolean): Observable<RefStaff> {
    return this.http.post<RefStaff>(`${this.api}/staff/members/${id}/active`, { active });
  }
}
