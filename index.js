const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const Stripe = require('stripe');

const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

// Load environment variables from .env file
dotenv.config();
const stripe = Stripe(`${process.env.STRIPE_SECRET_KEY}`);
const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());




const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.mtqkgun.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {

    await client.connect();


    const usersCollection = client.db("forumDB").collection('users')
    const annoucementsCollection = client.db("forumDB").collection('annoucements')
    const postsCollection = client.db("forumDB").collection('posts')
    const tagsCollection = client.db("forumDB").collection('tags')
    const commentsCollection = client.db("forumDB").collection('comments')



    //comment//***************************************************************** */

    app.get('/comments', async (req, res) => {
      const result = await commentsCollection.find().toArray();
      res.send(result);
    })

    app.get('/comments/:postId', async (req, res) => {
      const postId = req.params.postId;
      const comments = await commentsCollection.find({ postId }).toArray();
      res.send(comments);
    });


    app.post('/comments', async (req, res) => {
      const comment = req.body; // expects: { postId, email, text, createdAt }
      const exists = await commentsCollection.findOne({
        postId: comment.postId,
        email: comment.email,
        text: comment.text,
      });
      if (exists) return res.status(409).send({ message: "Duplicate comment" });

      const result = await commentsCollection.insertOne(comment);
      res.send(result);
    });


    app.put("/comments/reported/:id", async (req, res) => {
      const commentId = req.params.id;
      const { reported } = req.body;

      if (reported === undefined) {
        return res.status(400).json({ error: "Missing 'reported' value in request body" });
      }

      try {
        const result = await commentsCollection.updateOne(
          { _id: new ObjectId(commentId) },
          { $set: { reported } }
        );

        if (result.matchedCount === 0) {
          return res.status(404).json({ error: "Comment not found" });
        }

        res.json({ success: true, message: "Comment marked as reported" });
      } catch (error) {
        console.error("Error reporting comment:", error);
        res.status(500).json({ error: "Internal server error" });
      }
    });
    app.put("/comments/warned/:id", async (req, res) => {
      const commentId = req.params.id;
      const { warning } = req.body;

      if (warning === undefined) {
        return res.status(400).json({ error: "Missing 'reported' value in request body" });
      }

      try {
        const result = await commentsCollection.updateOne(
          { _id: new ObjectId(commentId) },
          { $set: { warning } }
        );

        if (result.matchedCount === 0) {
          return res.status(404).json({ error: "Comment not found" });
        }

        res.json({ success: true, message: "Comment marked as reported" });
      } catch (error) {
        console.error("Error reporting comment:", error);
        res.status(500).json({ error: "Internal server error" });
      }
    });

    app.delete('/comments/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await commentsCollection.deleteOne(query);
      res.send(result);
    })





    //tags //******************************************************************************************************** */


    app.get('/tags', async (req, res) => {
      const result = await tagsCollection.find().toArray();
      res.send(result);
    })

    app.get('/search', async (req, res) => {
      const tag = req.query.tag;
      const posts = await tagsCollection.find({ selectedTag: tag }).toArray();
      res.send(posts);
    });

    app.get('/tags/banner', async (req, res) => {
      try {
        const tags = await tagsCollection.find().limit(5).toArray();
        res.send(tags);
      } catch (error) {
        res.status(500).json({ error: 'Failed to fetch tags' });
      }
    });



    app.post('/tags', async (req, res) => {
      try {
        const { name } = req.body;

        // Check if the tag already exists (case-insensitive)
        const existingTag = await tagsCollection.findOne({ name: { $regex: `^${name}$`, $options: "i" } });

        if (existingTag) {
          return res.status(409).json({ message: "Tag already exists" }); // 409 Conflict
        }

        const result = await tagsCollection.insertOne({ name });
        res.status(201).json({ message: "Tag added successfully", result });

      } catch (error) {
        console.error("Error posting tag:", error);
        res.status(500).json({ message: "Internal server error" });
      }
    });


    // app.get('/search', async (req, res) => {
    //   const tag = req.query.tag;
    //   if (!tag) return res.status(400).json({ error: "Tag is required" });

    //   // Log the search
    //   await searchLogsCollection.insertOne({ tag, timestamp: new Date() });

    //   const posts = await postsCollection
    //     .find({ tag: { $regex: tag, $options: 'i' } })
    //     .sort({ createdAt: -1 })
    //     .toArray();

    //   res.send(posts);
    // });

    // 2️⃣ Get top 3 popular tags from logs
    // app.get('/popular-tags', async (req, res) => {
    //   const agg = [
    //     { $group: { _id: "$tag", count: { $sum: 1 } } },
    //     { $sort: { count: -1 } },
    //     { $limit: 3 }
    //   ];
    //   const result = await searchLogsCollection.aggregate(agg).toArray();
    //   const tags = result.map(item => item._id);
    //   res.send(tags);
    // });

    // app.get('/tags', async (req, res) => {
    //   const tags = await tagsCollection.find().toArray();
    //   res.send(tags.map(t => t.name));
    // });

    //posts//**************************************************************************************************************** */


    //     app.get('/posts', async (req, res) => {
    //   try {
    //     const sortBy = req.query.sort || 'time'; // 'popularity' or 'time'
    //     const page = parseInt(req.query.page) || 1;
    //     const limit = 5;
    //     const skip = (page - 1) * limit;

    //     let pipeline = [];

    //     // Optional: Add commentsCount from comments collection
    //     pipeline.push({
    //       $lookup: {
    //         from: 'comments',
    //         localField: '_id',
    //         foreignField: 'postId',
    //         as: 'comments'
    //       }
    //     });

    //     pipeline.push({
    //       $addFields: {
    //         voteDifference: { $subtract: ["$upVote", "$downVote"] },
    //         commentsCount: { $size: "$comments" }
    //       }
    //     });

    //     // Sort by vote or createdAt
    //     if (sortBy === 'popularity') {
    //       pipeline.push({ $sort: { voteDifference: -1 } });
    //     } else {
    //       pipeline.push({ $sort: { createdAt: -1 } });
    //     }

    //     // Pagination
    //     pipeline.push({ $skip: skip });
    //     pipeline.push({ $limit: limit });

    //     const posts = await db.collection("posts").aggregate(pipeline).toArray();
    //     res.send(posts);

    //   } catch (err) {
    //     console.error(err);
    //     res.status(500).send({ error: "Failed to fetch posts" });
    //   }
    // });


    // payment//*********************************************************************************************************************** */

    app.post("/create-payment-intent", async (req, res) => {

      const { amount, currency } = req.body;

      if (!amount || !currency) {
        return res.status(400).json({ error: "Amount and currency are required" });
      }

      try {
        const paymentIntent = await stripe.paymentIntents.create({
          amount,
          currency,
          payment_method_types: ["card"],
        });

        res.send({ clientSecret: paymentIntent.client_secret });
      } catch (error) {
        console.error("❌ Stripe error:", error);
        res.status(500).json({ error: "Failed to create payment intent" });
      }
    });




    //annoucements//************************************************************************************************************** */

    app.post('/announce', async (req, res) => {
      const post = req.body;
      const result = await annoucementsCollection.insertOne(post)
      res.send(result)
    })
    app.get('/announce', async (req, res) => {
      const result = await annoucementsCollection.find().toArray();
      res.send(result);
    })

    //     const announcementsCollection = db.collection("announcements");

    // // Get all announcements
    // app.get('/announcements', async (req, res) => {
    //   const announcements = await announcementsCollection
    //     .find({})
    //     .sort({ createdAt: -1 }) // newest first
    //     .toArray();
    //   res.send(announcements);
    // });

    // // Get announcement count
    // app.get('/announcement-count', async (req, res) => {
    //   const count = await announcementsCollection.countDocuments();
    //   res.send({ count });
    // });

    // // Add a new announcement (you can add admin check logic later)
    // app.post('/announcements', async (req, res) => {
    //   const { title, description, author } = req.body;

    //   if (!title || !description) {
    //     return res.status(400).json({ error: "Title and description required" });
    //   }

    //   const newAnnouncement = {
    //     title,
    //     description,
    //     author: author || "Admin",
    //     createdAt: new Date(),
    //   };

    //   const result = await announcementsCollection.insertOne(newAnnouncement);
    //   res.send(result);
    // });


    //posts//*************************************************************************** */

    app.post('/posts', async (req, res) => {
      const post = req.body;
      const result = await postsCollection.insertOne(post)
      res.send(result)
    })
    app.get('/posts', async (req, res) => {
      const result = await postsCollection.find().toArray();
      res.send(result);
    })

    app.get('/posts/mypost', async (req, res) => {
      try {
        const email = req.query.email;
        const query = email ? { email } : {};
        const result = await postsCollection
          .find(query)
          .sort({ createdAt: -1 }) // Sort newest first
          .limit(3)
          .toArray();

        res.send(result);
      } catch (error) {
        console.error(error);
        res.status(500).send({ error: 'Something went wrong' });
      }
    });

    app.get('/posts/:id', async (req, res) => {
      const id = req.params.id;
      try {
        const post = await postsCollection.findOne({ _id: new ObjectId(id) });
        if (!post) {
          return res.status(404).send({ message: "Post not found" });
        }
        res.send(post);
      } catch (err) {
        res.status(500).send({ error: "Invalid ID or Server Error" });
      }
    });

    app.patch("/posts/update/:id", async (req, res) => {
      const id = req.params.id;
      const { title, description, selectedTag } = req.body;

      const result = await postsCollection.updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            title,
            description,
            selectedTag,
          },
        }
      );

      res.send(result);

    });

    app.delete('/posts/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await postsCollection.deleteOne(query);
       const commentResult = await commentsCollection.deleteMany({ postId: id });
      res.send(result,commentResult);
    })

    app.put("/posts/commentCount/:id", async (req, res) => {
      const id = req.params.id;
      const { commentsCount } = req.body;

      if (commentsCount === undefined) {
        return res.status(400).json({ error: "Missing commentsCount in request body" });
      }

      const query = { _id: new ObjectId(id) };

      try {
        const result = await postsCollection.updateOne(
          query,
          { $set: { commentsCount } }
        );

        if (result.matchedCount === 0) {
          return res.status(404).json({ error: "Post not found" });
        }

        res.json({ success: true, message: "Comments count updated" });
      } catch (error) {
        console.error("Error updating comments count:", error);
        res.status(500).json({ error: "Internal server error" });
      }
    });

    app.put('/posts/vote/:id', async (req, res) => {
      const { email, type } = req.body;
      const postId = req.params.id;

      const post = await postsCollection.findOne({ _id: new ObjectId(postId) });
      if (!post) return res.status(404).send('Post not found');

      const alreadyUp = post.upVotedBy?.includes(email);
      const alreadyDown = post.downVotedBy?.includes(email);

      if (type === 'up') {
        if (alreadyUp) return res.status(400).send('Already upvoted');

        await postsCollection.updateOne(
          { _id: new ObjectId(postId) },
          {
            $inc: { upVote: 1 },
            $addToSet: { upVotedBy: email },
            $pull: { downVotedBy: email }
          }
        );
      } else if (type === 'down') {
        if (alreadyDown) return res.status(400).send('Already downvoted');

        await postsCollection.updateOne(
          { _id: new ObjectId(postId) },
          {
            $inc: { downVote: 1 },
            $addToSet: { downVotedBy: email },
            $pull: { upVotedBy: email }
          }
        );
      }

      res.send({ message: 'Vote recorded successfully' });
    });





    //users//******************************************************************************** */

    app.get('/users', async (req, res) => {
      const result = await usersCollection.find().toArray();
      res.send(result);
    })
    // app.get('/populerCourses', async (req, res) => {
    //   const result = await courseCollection.find().sort({ enrollment: -1 }).toArray();
    //   res.send(result);
    // })

    // app.get('/courses/:id', async (req, res) => {
    //   const id = req.params.id;
    //   const query = { _id: new ObjectId(id) };
    //   const result = await courseCollection.findOne(query);
    //   res.send(result);
    // })

    app.get('/users', async (req, res) => {
      const result = await usersCollection.find().toArray();
      res.send(result);
    })

    app.post('/users', async (req, res) => {

      const newUser = req.body;
      const existingUser = await usersCollection.findOne({ email: newUser.email });
      if (!existingUser) {
        const result = await usersCollection.insertOne(newUser)
        res.send(result)
      }
      else {
        res.send("already regitered")
      }
    })


    app.put("/users/membership/:email", async (req, res) => {
      const email = req.params.email;
      const { membership } = req.body;

      if (!membership) {
        return res.status(400).json({ error: "Missing membership value in body" });
      }

      try {
        const result = await usersCollection.updateOne(
          { email },
          { $set: { membership } }
        );

        if (result.matchedCount === 0) {
          return res.status(404).json({ error: "User not found" });
        }

        res.json({ success: true, message: "Membership updated" });
      } catch (error) {
        console.error("Error updating membership:", error);
        res.status(500).json({ error: "Internal server error" });
      }
    });

    app.put('/users/:id', async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const option = { upsert: true }
      const updatedRole = req.body;
      const updatedDoc = {
        $set: updatedRole
      }
      const result = await usersCollection.updateOne(filter, updatedDoc, option)
      res.send(result);
    })

    app.put("/users/postCount/:email", async (req, res) => {
      const email = req.params.email;
      const { postCount } = req.body;

      if (!postCount) {
        return res.status(400).json({ error: "Missing membership value in body" });
      }

      try {
        const result = await usersCollection.updateOne(
          { email },
          { $set: { postCount } }
        );

        if (result.matchedCount === 0) {
          return res.status(404).json({ error: "User not found" });
        }

        res.json({ success: true, message: "Membership updated" });
      } catch (error) {
        console.error("Error updating membership:", error);
        res.status(500).json({ error: "Internal server error" });
      }
    });

    // app.put('/courses/:id', async (req, res) => {
    //   const id = req.params.id;
    //   const filter = { _id: new ObjectId(id) };
    //   const option = { upsert: true }
    //   const updatedPlant = req.body;
    //   const updatedDoc = {
    //     $set: updatedPlant
    //   }
    //   const result = await courseCollection.updateOne(filter, updatedDoc, option)
    //   res.send(result);
    // })

    // app.patch("/courses/:id", async (req, res) => {
    //   const id = req.params.id;
    //   const { enrollment, seat } = req.body;

    //   const result = await courseCollection.updateOne(
    //     { _id: new ObjectId(id) },
    //     {
    //       $set: {
    //         enrollment,
    //         seat,
    //       },
    //     }
    //   );

    //   res.send(result);

    // });

    // app.delete('/courses/:id', async (req, res) => {
    //   const id = req.params.id;
    //   const query = { _id: new ObjectId(id) };
    //   const result = await courseCollection.deleteOne(query);
    //   res.send(result);
    // })


    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {


  }
}
run().catch(console.dir);


app.get('/', (req, res) => {
  res.send('Forum website is running')
})

app.listen(port, () => {
  console.log(`Forum server is running on port ${port}`)
})