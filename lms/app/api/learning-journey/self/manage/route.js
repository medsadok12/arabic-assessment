import { getSelfLearningManage, selfJson, selfFailure } from '../../../../../lib/self-learning-server';
export const dynamic = 'force-dynamic';
export async function GET() { try { return selfJson(await getSelfLearningManage()); } catch (error) { return selfFailure(error); } }
