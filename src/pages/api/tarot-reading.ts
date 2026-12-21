import type { NextApiRequest, NextApiResponse } from "next"
import { authMiddleware } from "../../middleware/auth"
import { errorHandler } from "../../middleware/errorHandler"
import { requestLogger } from "../../middleware/requestLogger"
import { rateLimitMiddleware } from "../../middleware/rateLimit"
import { withCsrf } from "../../middleware/csrf"
import { drawReading } from "../../readings/drawReading"
import { historyEntry } from "../../readings/historyEntry"
import { connectToDatabase } from "../../utils/database"
import { Reading } from "../../models/Reading"
import logger from "../../utils/logger"
import { ValidationError, DatabaseError } from "../../types/errors"

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { userId } = req
  if (!userId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }
  if (req.method === "POST") {
    const result = drawReading(req.body?.spreadName)
    if (!result) throw new ValidationError("Invalid spread name")
    const { spreadName, reading, interpretation } = result

    try {
      await connectToDatabase()
      const newReading = new Reading(historyEntry(userId, result))
      await newReading.save()

      logger.info("New reading created", { userId, spreadName })

      res.status(200).json({ reading, interpretation, readingId: newReading._id })
    } catch (error) {
      throw new DatabaseError("Failed to save reading")
    }
  } else if (req.method === "PUT") {
    const { readingId, rating } = req.body ?? {}

    if (typeof readingId !== "string" || !/^[a-f0-9]{24}$/i.test(readingId) ||
        !Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new ValidationError("Invalid rating data")
    }

    try {
      await connectToDatabase()
      const updatedReading = await Reading.findOneAndUpdate(
        { _id: readingId, userId },
        { rating },
        { new: true },
      )

      if (!updatedReading) {
        throw new ValidationError("Reading not found")
      }

      logger.info("Reading rated", { userId: req.userId, readingId, rating })

      res.status(200).json({ message: "Rating updated successfully", reading: updatedReading })
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError("Failed to update rating")
    }
  } else {
    res.status(405).json({ message: "Method not allowed" })
  }
}

export default rateLimitMiddleware(authMiddleware(withCsrf(requestLogger(errorHandler(handler)))))

