import { RoleGate } from '@/components/layout/RoleGate';
import Inventory from '@/views/hospital/Inventory';
export default function Page() { return <RoleGate roles={['HOSPITAL']}><Inventory /></RoleGate>; }
