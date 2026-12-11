import mongoose from 'mongoose'

export interface DbConnection {
  close(): Promise<void>
}

/** Connects Mongoose 8 with its defaults: no deprecated flags, no callbacks. */
export async function connectDb(uri: string): Promise<DbConnection> {
  await mongoose.connect(uri)
  return {
    close: () => mongoose.disconnect(),
  }
}
